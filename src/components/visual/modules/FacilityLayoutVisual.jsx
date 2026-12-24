import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import { solvePairwiseExchange } from '../../../services/om/facilityLayoutEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'job_shop_2x3',
    label: '6-Dept Job Shop (2×3 Floorplan)',
    rows: 2,
    cols: 3,
    departments: ['A', 'B', 'C', 'D', 'E', 'F'],
    assignment: [0, 1, 2, 3, 4, 5],
    flowMatrix: [
      [0, 50, 10, 0, 80, 0],
      [20, 0, 60, 10, 0, 30],
      [0, 15, 0, 70, 0, 10],
      [10, 0, 20, 0, 90, 40],
      [40, 0, 0, 20, 0, 75],
      [0, 10, 5, 10, 15, 0],
    ],
  },
  {
    id: 'cell_2x2',
    label: '4-Dept Manufacturing Cell (2×2)',
    rows: 2,
    cols: 2,
    departments: ['RCV', 'FAB', 'ASM', 'SHP'],
    assignment: [0, 2, 1, 3],
    flowMatrix: [
      [0, 90, 10, 0],
      [0, 0, 85, 15],
      [0, 10, 0, 100],
      [0, 0, 0, 0],
    ],
  },
];

const DEPT_COLORS = [
  'var(--viz-series-1)',
  'var(--viz-series-2)',
  'var(--viz-series-3)',
  'var(--viz-series-5)',
  'var(--viz-series-6)',
  'var(--viz-series-4)',
  'var(--viz-optimal)',
  'var(--viz-axis)',
];

const FacilityLayoutVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [rows, setRows] = useState(PRESETS[0].rows);
  const [cols, setCols] = useState(PRESETS[0].cols);
  const [departments, setDepartments] = useState(PRESETS[0].departments);
  const [assignment, setAssignment] = useState(PRESETS[0].assignment);
  const [baselineCost, setBaselineCost] = useState(null);
  const [flowMatrix, setFlowMatrix] = useState(PRESETS[0].flowMatrix);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setRows(p.rows);
    setCols(p.cols);
    setDepartments([...p.departments]);
    setAssignment([...p.assignment]);
    setFlowMatrix(p.flowMatrix.map((r) => [...r]));
    setBaselineCost(null);
    setSelectedSlot(null);
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    setSelectedSlot(null);
    const n = departments.length;
    const nextFlow = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (__, j) => (i === j ? 0 : Math.floor(Math.random() * 9) * 10))
    );
    setFlowMatrix(nextFlow);
    setBaselineCost(null);
  };

  const lockout = useMemo(
    () =>
      checkMatchesCurrentDailyProblem('LY', {
        mode: 'PAIRWISE_EXCHANGE',
        departments,
        flowMatrix,
        rows,
        cols,
      }),
    [departments, flowMatrix, rows, cols]
  );

  // Compute current rectilinear material handling cost sum(f_ij * d_ij)
  const layoutStats = useMemo(() => {
    const n = departments.length;
    const slotCoords = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        slotCoords.push({ r, c });
      }
    }
    let totalCost = 0;
    let totalFlow = 0;
    const activeLinks = [];

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const f = Number(flowMatrix[i]?.[j]) || 0;
        if (f <= 0) continue;
        const sc1 = slotCoords[assignment[i]];
        const sc2 = slotCoords[assignment[j]];
        if (!sc1 || !sc2) continue;
        const d = Math.abs(sc1.r - sc2.r) + Math.abs(sc1.c - sc2.c);
        totalCost += f * d;
        totalFlow += f;
        activeLinks.push({ i, j, f, d, cost: f * d, s1: assignment[i], s2: assignment[j] });
      }
    }
    return { totalCost, totalFlow, activeLinks, slotCoords };
  }, [departments, flowMatrix, rows, cols, assignment]);

  const handleSlotClick = (slotIdx) => {
    if (selectedSlot === null) {
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    if (baselineCost === null) setBaselineCost(layoutStats.totalCost);

    // Swap departments at selectedSlot and slotIdx
    setAssignment((prev) => {
      const next = [...prev];
      const dA = next.indexOf(selectedSlot);
      const dB = next.indexOf(slotIdx);
      if (dA !== -1 && dB !== -1) {
        next[dA] = slotIdx;
        next[dB] = selectedSlot;
      } else if (dA !== -1) {
        next[dA] = slotIdx;
      } else if (dB !== -1) {
        next[dB] = selectedSlot;
      }
      return next;
    });
    setSelectedSlot(null);
  };

  const runCraftOptimize = () => {
    if (lockout?.isMatch) return;
    if (baselineCost === null) setBaselineCost(layoutStats.totalCost);
    const res = solvePairwiseExchange({
      departments,
      flowMatrix,
      rows,
      cols,
      initialAssignment: assignment,
    });
    if (res && !res.error && Array.isArray(res.finalGrid)) {
      const normDepts = departments.map((d) => String(d).trim().toUpperCase());
      const nextAssign = [...assignment];
      res.finalGrid.forEach((rowArr, r) => {
        rowArr.forEach((lbl, c) => {
          const dIdx = normDepts.indexOf(lbl);
          if (dIdx !== -1) {
            nextAssign[dIdx] = r * cols + c;
          }
        });
      });
      setAssignment(nextAssign);
      setSelectedSlot(null);
    }
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && Array.isArray(cfg.flowMatrix) && (Array.isArray(cfg.departments) || Array.isArray(cfg.labels))) {
      const depts = cfg.departments || cfg.labels;
      const r = cfg.rows || 2;
      const c = cfg.cols || Math.ceil(depts.length / 2);
      setRows(r);
      setCols(c);
      setDepartments(depts);
      setFlowMatrix(cfg.flowMatrix);
      setAssignment(Array.isArray(cfg.assignment) ? cfg.assignment : depts.map((_, i) => i));
      setBaselineCost(null);
    } else {
      setImportError('JSON file does not contain compatible Facility Layout departments & flow matrix.');
    }
  };

  const W = 900;
  const H = 540;
  const PAD = 48;
  const gridW = W - PAD * 2;
  const gridH = H - PAD * 2;
  const cellW = gridW / Math.max(1, cols);
  const cellH = gridH / Math.max(1, rows);

  const slotCenter = (slotIdx) => {
    const r = Math.floor(slotIdx / cols);
    const c = slotIdx % cols;
    return { x: PAD + c * cellW + cellW / 2, y: PAD + r * cellH + cellH / 2 };
  };

  const maxF = Math.max(1, ...layoutStats.activeLinks.map((l) => l.f));
  const deltaCost = baselineCost !== null ? layoutStats.totalCost - baselineCost : 0;

  const renderSvg = () => (
    <g>
      <defs>
        <marker id="fl-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-optimal)" />
        </marker>
      </defs>

      {/* Grid Blocks */}
      {Array.from({ length: rows * cols }, (_, slotIdx) => {
        const r = Math.floor(slotIdx / cols);
        const c = slotIdx % cols;
        const x = PAD + c * cellW;
        const y = PAD + r * cellH;
        const deptIdx = assignment.indexOf(slotIdx);
        const isEmpty = deptIdx === -1;
        const isSelected = selectedSlot === slotIdx;
        const col = isEmpty ? 'var(--border-subtle)' : DEPT_COLORS[deptIdx % DEPT_COLORS.length];

        return (
          <g
            key={`slot-${slotIdx}`}
            data-no-pan="true"
            style={{ cursor: 'pointer' }}
            onClick={() => handleSlotClick(slotIdx)}
            onMouseEnter={() => {
              if (!isEmpty) {
                setTooltip({
                  x: x + cellW / 2,
                  y: y + 18,
                  title: `DEPT ${departments[deptIdx]} (Slot ${r + 1},${c + 1})`,
                  lines: ['Click two blocks to swap positions & recalculate cost'],
                });
              }
            }}
            onMouseLeave={() => setTooltip(null)}
          >
            <rect
              x={x + 6}
              y={y + 6}
              width={cellW - 12}
              height={cellH - 12}
              rx="8"
              fill={isEmpty ? 'var(--viz-surface)' : col}
              fillOpacity={isEmpty ? 0.45 : isSelected ? 0.34 : 0.16}
              stroke={isSelected ? 'var(--viz-optimal)' : col}
              strokeWidth={isSelected ? 3.5 : 2}
              strokeDasharray={isEmpty ? '6 4' : undefined}
            />
            <text x={x + 18} y={y + 26} fill="var(--text-dim)" fontSize="10.5" fontWeight="700">
              [{r + 1},{c + 1}]
            </text>
            <text
              x={x + cellW / 2}
              y={y + cellH / 2 + 6}
              fill={isEmpty ? 'var(--text-dim)' : 'var(--text-main)'}
              fontSize="20"
              fontWeight="800"
              textAnchor="middle"
            >
              {isEmpty ? 'EMPTY' : departments[deptIdx]}
            </text>
          </g>
        );
      })}

      {/* Weighted Inter-Department Flow Arrows */}
      {layoutStats.activeLinks.map((lnk, idx) => {
        const r1 = Math.floor(lnk.s1 / cols);
        const c1 = lnk.s1 % cols;
        const r2 = Math.floor(lnk.s2 / cols);
        const c2 = lnk.s2 % cols;
        const p1 = slotCenter(lnk.s1);
        const p2 = slotCenter(lnk.s2);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy) || 1;
        const isNonAdjacent = Math.abs(r1 - r2) > 1 || Math.abs(c1 - c2) > 1;
        const nx = (-dy / dist) * 10;
        const ny = (dx / dist) * 10;
        const ux = (dx / dist) * 32;
        const uy = (dy / dist) * 32;
        const sx = p1.x + ux + nx;
        const sy = p1.y + uy + ny;
        const ex = p2.x - ux + nx;
        const ey = p2.y - uy + ny;
        const weight = lnk.f / maxF;

        // Curve non-adjacent arrows outward so flow badges never cover intermediate slot letters (e.g. B, E)
        let badgeX = (sx + ex) / 2;
        let badgeY = (sy + ey) / 2;
        let pathD = null;
        if (isNonAdjacent) {
          const midX = (sx + ex) / 2;
          const midY = (sy + ey) / 2;
          const gridCenterX = PAD + gridW / 2;
          const gridCenterY = PAD + gridH / 2;
          const perpX = -dy / dist;
          const perpY = dx / dist;
          // Push curve outward away from grid center (fallback to negative perpendicular)
          const toCenterX = midX - gridCenterX;
          const toCenterY = midY - gridCenterY;
          const sign = perpX * toCenterX + perpY * toCenterY >= 0 ? 1 : -1;
          const curveAmp = Math.min(82, Math.max(58, cellH * 0.42));
          const cx = midX + perpX * sign * curveAmp;
          const cy = midY + perpY * sign * curveAmp;
          pathD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
          // Quadratic Bézier midpoint B(0.5)
          badgeX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
          badgeY = 0.25 * sy + 0.5 * cy + 0.25 * ey;
        }

        return (
          <g key={`lnk-${idx}`} pointerEvents="none">
            {pathD ? (
              <path
                d={pathD}
                fill="none"
                stroke="var(--viz-optimal)"
                strokeOpacity={0.35 + weight * 0.6}
                strokeWidth={1.5 + weight * 3.5}
                markerEnd="url(#fl-arrow)"
              />
            ) : (
              <line
                x1={sx}
                y1={sy}
                x2={ex}
                y2={ey}
                stroke="var(--viz-optimal)"
                strokeOpacity={0.35 + weight * 0.6}
                strokeWidth={1.5 + weight * 3.5}
                markerEnd="url(#fl-arrow)"
              />
            )}
            <rect
              x={badgeX - 16}
              y={badgeY - 9}
              width="32"
              height="18"
              rx="4"
              fill="var(--viz-tooltip-bg)"
              stroke="var(--border-subtle)"
            />
            <text x={badgeX} y={badgeY + 4} fill="var(--viz-optimal)" fontSize="10" fontWeight="800" textAnchor="middle">
              {lnk.f}
            </text>
          </g>
        );
      })}
    </g>
  );

  return (
    <VisualEditorLayout
      controlsTitle="FACILITY BLOCK CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">FLOORPLAN GRID &amp; CRAFT</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <label style={{ fontSize: '0.74rem' }}>
                ROWS
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={rows}
                  onChange={(e) => setRows(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.74rem' }}>
                COLS
                <input
                  type="number"
                  min={2}
                  max={4}
                  value={cols}
                  onChange={(e) => setCols(Math.max(2, Math.min(4, Number(e.target.value) || 2)))}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
            </div>
            <button
              type="button"
              disabled={lockout?.isMatch}
              onClick={runCraftOptimize}
              className="pill-button"
              style={{ width: '100%', fontSize: '0.78rem', padding: '7px 10px', marginTop: '6px' }}
            >
              RUN CRAFT PAIRWISE OPTIMIZE ★
            </button>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">FROM–TO FLOW MATRIX ({departments.length}×{departments.length})</div>
            <div className="viz-matrix-scroll">
              <div style={{ display: 'grid', gridTemplateColumns: `28px repeat(${departments.length}, minmax(44px, 1fr))`, gap: '3px', minWidth: `${32 + departments.length * 48}px`, fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700, textAlign: 'center' }}>
                <span />
                {departments.map((d, ci) => (
                  <span key={`hdr-${ci}`}>{d}</span>
                ))}
              </div>
              {flowMatrix.map((row, rIdx) => (
                <div key={rIdx} style={{ display: 'grid', gridTemplateColumns: `28px repeat(${departments.length}, minmax(44px, 1fr))`, gap: '3px', minWidth: `${32 + departments.length * 48}px`, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>{departments[rIdx]}</span>
                  {row.map((val, cIdx) => (
                    <input
                      key={cIdx}
                      type="number"
                      min="0"
                      disabled={rIdx === cIdx}
                      value={rIdx === cIdx ? 0 : val}
                      onChange={(e) =>
                        setFlowMatrix((prev) =>
                          prev.map((r, ri) => (ri === rIdx ? r.map((v, ci) => (ci === cIdx ? Number(e.target.value) || 0 : v)) : r))
                        )
                      }
                      className="pill-input"
                      style={{ fontSize: '0.72rem', opacity: rIdx === cIdx ? 0.4 : 1 }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="FACILITY BLOCK DIAGRAM — CLICK TWO BLOCKS TO SWAP"
          moduleId="facility-layout"
          exportPrefix="pod_facility_layout"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={selectedSlot !== null ? 'SELECT SECOND BLOCK TO SWAP' : `COST Z = ${formatVizNumber(layoutStats.totalCost, formatConfig)}`}
          statusVariant={deltaCost < 0 ? 'optimal' : 'normal'}
          tooltip={tooltip}
          showGridToggle={false}
          metrics={[
            { label: 'Total Handling Cost', value: formatVizNumber(layoutStats.totalCost, formatConfig), highlight: true },
            { label: 'Total Flow', value: formatVizNumber(layoutStats.totalFlow, formatConfig) },
            ...(baselineCost !== null
              ? [{ label: 'Δ vs Initial', value: `${deltaCost > 0 ? '+' : ''}${formatVizNumber(deltaCost, formatConfig)}`, highlight: deltaCost < 0 }]
              : []),
          ]}
          configData={{ rows, cols, departments, assignment, flowMatrix }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Click 2 Blocks to Swap', color: 'var(--viz-optimal)' },
            { label: 'Material Flow Vector (f_ij)', color: 'var(--viz-optimal)' },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default FacilityLayoutVisual;
