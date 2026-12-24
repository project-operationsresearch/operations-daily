import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { computeNiceTicks, createLinearScale, formatVizNumber } from '../../../services/visual/chartScaleUtils';

const PRESETS = [
  {
    id: 'mfg_defects',
    label: 'Manufacturing: PCB & Assembly Defects',
    problem: 'PCB Assembly Defect Check Sheet',
    units: 'defects',
    show80Cutoff: true,
    items: [
      { id: 1, category: 'Solder Bridge', count: 48 },
      { id: 2, category: 'Missing Part', count: 31 },
      { id: 3, category: 'Cold Joint', count: 19 },
      { id: 4, category: 'Tombstoning', count: 8 },
      { id: 5, category: 'Board Warp', count: 5 },
      { id: 6, category: 'Silkscreen Blur', count: 3 },
      { id: 7, category: 'Bent Pin', count: 2 },
    ],
  },
  {
    id: 'line_downtime',
    label: 'Assembly Line: Unplanned Downtime (min)',
    problem: 'Line 2 Unplanned Downtime Causes',
    units: 'min',
    show80Cutoff: true,
    items: [
      { id: 1, category: 'Feeder Jam', count: 145 },
      { id: 2, category: 'Sensor Fault', count: 92 },
      { id: 3, category: 'Conveyor Slip', count: 44 },
      { id: 4, category: 'Air Pressure Drop', count: 24 },
      { id: 5, category: 'Label Jam', count: 15 },
      { id: 6, category: 'Safety Door Trip', count: 10 },
    ],
  },
  {
    id: 'service_issues',
    label: 'Service Ops: Order Fulfillment Issues',
    problem: 'Warehouse Fulfillment Defect Log',
    units: 'tickets',
    show80Cutoff: true,
    items: [
      { id: 1, category: 'Late Carrier Pickup', count: 64 },
      { id: 2, category: 'Wrong SKU Packed', count: 38 },
      { id: 3, category: 'Damaged Carton', count: 18 },
      { id: 4, category: 'Invoice Mismatch', count: 9 },
      { id: 5, category: 'Duplicate Label', count: 5 },
      { id: 6, category: 'Missing Insert', count: 4 },
    ],
  },
];

function cloneItems(items) {
  return items.map((it, idx) => ({
    id: it.id ?? idx + 1,
    category: String(it.category || `Category ${idx + 1}`),
    count: Math.max(0, Number(it.count) || 0),
  }));
}

const ParetoChartVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [units, setUnits] = useState(PRESETS[0].units);
  const [show80Cutoff, setShow80Cutoff] = useState(true);
  const [items, setItems] = useState(() => cloneItems(PRESETS[0].items));
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setProblem(p.problem);
    setUnits(p.units);
    setShow80Cutoff(p.show80Cutoff);
    setItems(cloneItems(p.items));
    setTooltip(null);
    setImportError('');
  };

  const handleRandomize = () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    applyPreset(pick.id);
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || !Array.isArray(cfg.items) || cfg.items.length < 2) {
      setImportError('JSON file does not contain valid Pareto Check Sheet items.');
      return;
    }
    setProblem(typeof cfg.problem === 'string' && cfg.problem.trim() ? cfg.problem : 'Pareto & Check Sheet');
    setUnits(typeof cfg.units === 'string' && cfg.units.trim() ? cfg.units : 'count');
    if (typeof cfg.show80Cutoff === 'boolean') setShow80Cutoff(cfg.show80Cutoff);
    setItems(cloneItems(cfg.items));
  };

  const adjustCount = (id, delta) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, count: Math.max(0, (Number(it.count) || 0) + delta) } : it))
    );
  };

  const addCategory = () => {
    if (items.length >= 14) return;
    setItems((prev) => [...prev, { id: Date.now(), category: `Cause ${prev.length + 1}`, count: 5 }]);
  };

  const removeCategory = (id) => {
    if (items.length <= 2) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const pareto = useMemo(() => {
    const sorted = [...items]
      .map((it, idx) => ({
        ...it,
        category: String(it.category || `Cause ${idx + 1}`).trim() || `Cause ${idx + 1}`,
        count: Math.max(0, Number(it.count) || 0),
      }))
      .sort((a, b) => b.count - a.count);

    const total = sorted.reduce((acc, it) => acc + it.count, 0);
    let running = 0;
    let firstCutoffIndex = -1;
    const rows = [];

    for (let idx = 0; idx < sorted.length; idx++) {
      const it = sorted[idx];
      running += it.count;
      const sharePct = total > 0 ? (it.count / total) * 100 : 0;
      const cumPct = total > 0 ? (running / total) * 100 : 0;
      if (total > 0 && firstCutoffIndex === -1 && cumPct >= 80 - 1e-6) {
        firstCutoffIndex = idx;
      }
      rows.push({
        ...it,
        rank: idx + 1,
        cumCount: running,
        sharePct,
        cumPct,
      });
    }

    const cutoffIdx = firstCutoffIndex === -1 ? rows.length - 1 : firstCutoffIndex;
    const enriched = rows.map((r, idx) => ({
      ...r,
      isVitalFew: total > 0 && idx <= cutoffIdx && r.count > 0,
    }));

    const vitalFewList = enriched.filter((r) => r.isVitalFew);

    return {
      rows: enriched,
      total,
      cutoffIdx,
      vitalFewCount: vitalFewList.length,
      vitalFewPct: vitalFewList.length > 0 ? vitalFewList[vitalFewList.length - 1].cumPct : 0,
      topCategory: enriched[0] || null,
    };
  }, [items]);

  const showBarTooltip = (e, fallbackX, fallbackY, payload) => {
    const vp = e.currentTarget.closest('.viz-svg-viewport')?.getBoundingClientRect();
    if (vp) {
      setTooltip({ x: e.clientX - vp.left, y: e.clientY - vp.top, ...payload });
    } else {
      setTooltip({ x: fallbackX, y: fallbackY, ...payload });
    }
  };

  const W = 960;
  const H = 560;
  const PAD = { left: 82, right: 82, top: 56, bottom: 112 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const renderSvg = (showGrid) => {
    const rows = pareto.rows;
    const yMax = Math.max(10, pareto.total);
    const freqTicks = computeNiceTicks(0, yMax, 6);
    const syFreq = createLinearScale(0, yMax, PAD.top + plotH, PAD.top);
    const syPct = createLinearScale(0, 100, PAD.top + plotH, PAD.top);

    const slotW = plotW / Math.max(1, rows.length);
    const barW = Math.min(72, Math.max(20, slotW * 0.62));
    const cx = (idx) => PAD.left + (idx + 0.5) * slotW;

    const polyPoints = rows.map((r, i) => `${cx(i).toFixed(1)},${syPct(r.cumPct).toFixed(1)}`).join(' ');
    const y80 = syPct(80);
    const cutoffDropX =
      pareto.total > 0 && pareto.cutoffIdx >= 0 && pareto.cutoffIdx < rows.length - 1
        ? PAD.left + (pareto.cutoffIdx + 1) * slotW
        : null;

    return (
      <g>
        {/* Plot background */}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={plotW}
          height={plotH}
          fill="var(--viz-surface)"
          fillOpacity="0.6"
          stroke="var(--border-subtle)"
          strokeWidth="1.2"
        />

        {/* Horizontal % Gridlines (0%, 20%, ..., 100%) */}
        {[0, 20, 40, 60, 80, 100].map((pct) => {
          const py = syPct(pct);
          return (
            <g key={`pct-${pct}`}>
              {showGrid && (
                <line x1={PAD.left} y1={py} x2={PAD.left + plotW} y2={py} stroke="var(--viz-grid-minor)" strokeWidth="1" />
              )}
              <text x={PAD.left + plotW + 10} y={py + 4} fill="var(--viz-optimal)" fontSize="11" fontWeight="700">
                {pct}%
              </text>
            </g>
          );
        })}

        {/* Left Y Axis Frequency Ticks */}
        {freqTicks.ticks
          .filter((t) => t >= 0 && t <= yMax + 1e-6)
          .map((t, idx) => {
            const py = syFreq(t);
            return (
              <g key={`fq-${idx}`}>
                <line x1={PAD.left - 5} y1={py} x2={PAD.left} y2={py} stroke="var(--viz-axis)" strokeWidth="1.5" />
                <text x={PAD.left - 10} y={py + 4} fill="var(--viz-axis)" fontSize="11" fontWeight="700" textAnchor="end">
                  {formatVizNumber(t, formatConfig)}
                </text>
              </g>
            );
          })}

        {/* Axis Titles */}
        <text
          x={24}
          y={PAD.top + plotH / 2}
          fill="var(--viz-axis-label)"
          fontSize="11.5"
          fontWeight="800"
          textAnchor="middle"
          transform={`rotate(-90 24 ${PAD.top + plotH / 2})`}
        >
          FREQUENCY ({units.toUpperCase()})
        </text>
        <text
          x={W - 22}
          y={PAD.top + plotH / 2}
          fill="var(--viz-optimal)"
          fontSize="11.5"
          fontWeight="800"
          textAnchor="middle"
          transform={`rotate(90 ${W - 22} ${PAD.top + plotH / 2})`}
        >
          CUMULATIVE %
        </text>

        {/* Chart Title */}
        <text x={PAD.left} y={32} fill="var(--text-main)" fontSize="13.5" fontWeight="800" letterSpacing="1.2">
          {String(problem || 'PARETO & CHECK SHEET').toUpperCase()}
        </text>

        {/* Sorted Pareto Bars */}
        {rows.map((r, i) => {
          const xCenter = cx(i);
          const bx = xCenter - barW / 2;
          const by = syFreq(r.count);
          const bh = Math.max(0, PAD.top + plotH - by);
          const barColor = r.isVitalFew ? 'var(--viz-series-1)' : 'var(--viz-series-2)';
          const shortCat = r.category.length > 16 ? `${r.category.slice(0, 15)}…` : r.category;

          return (
            <g
              key={r.id || r.category + i}
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) =>
                showBarTooltip(e, xCenter, by, {
                  title: `#${r.rank} · ${r.category}`,
                  lines: [
                    `Count: ${formatVizNumber(r.count, formatConfig)} ${units}`,
                    `Share: ${r.sharePct.toFixed(1)}% · Cumulative: ${r.cumPct.toFixed(1)}%`,
                    `Class: ${r.isVitalFew ? 'VITAL FEW (≤ 80%)' : 'USEFUL MANY (> 80%)'}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={bx}
                y={by}
                width={barW}
                height={bh}
                rx="3"
                fill={barColor}
                fillOpacity={r.isVitalFew ? 0.55 : 0.3}
                stroke={barColor}
                strokeWidth="2"
              />
              <text
                x={xCenter}
                y={bh >= 28 ? by + 17 : Math.max(PAD.top + 14, by - 6)}
                fill="var(--text-main)"
                fontSize="11"
                fontWeight="800"
                textAnchor="middle"
              >
                {formatVizNumber(r.count, formatConfig)}
              </text>
              <text
                x={xCenter}
                y={PAD.top + plotH + 18}
                fill="var(--viz-axis)"
                fontSize="10.5"
                fontWeight="700"
                textAnchor="end"
                transform={`rotate(-26 ${xCenter} ${PAD.top + plotH + 18})`}
              >
                {shortCat}
              </text>
            </g>
          );
        })}

        {/* 80% Cutoff Reference Line & Vital Few Divider */}
        {show80Cutoff && pareto.total > 0 && (
          <g>
            <line
              x1={PAD.left}
              y1={y80}
              x2={PAD.left + plotW}
              y2={y80}
              stroke="var(--viz-critical)"
              strokeWidth="2"
              strokeDasharray="7 5"
            />
            {cutoffDropX !== null && (
              <line
                x1={cutoffDropX}
                y1={y80}
                x2={cutoffDropX}
                y2={PAD.top + plotH}
                stroke="var(--viz-critical)"
                strokeWidth="1.8"
                strokeDasharray="4 4"
              />
            )}
            <rect
              x={PAD.left + 10}
              y={y80 - 22}
              width="126"
              height="18"
              rx="4"
              fill="var(--viz-tooltip-bg)"
              stroke="var(--viz-critical)"
              strokeWidth="1.2"
            />
            <text x={PAD.left + 73} y={y80 - 9} fill="var(--viz-critical)" fontSize="10" fontWeight="800" textAnchor="middle">
              80% VITAL FEW CUTOFF
            </text>
          </g>
        )}

        {/* Cumulative % Polyline & Points */}
        {pareto.total > 0 && rows.length >= 2 && (
          <polyline
            points={polyPoints}
            fill="none"
            stroke="var(--viz-optimal)"
            strokeWidth="2.8"
            strokeLinejoin="round"
            style={{ pointerEvents: 'none' }}
          />
        )}
        {pareto.total > 0 &&
          rows.map((r, i) => {
            const xCenter = cx(i);
            const by = syFreq(r.count);
            const bh = Math.max(0, PAD.top + plotH - by);
            const py = syPct(r.cumPct);
            const countY = bh >= 28 ? by + 17 : Math.max(PAD.top + 14, by - 6);
            // Place % label below right-tail points near top border so it never crosses the polyline
            let pctY = py < PAD.top + 24 ? py + 16 : py - 11;
            // Ensure vertical separation from the bar count label
            if (Math.abs(pctY - countY) < 16) {
              pctY = py - 14 >= PAD.top + 10 ? py - 14 : py + 18;
            }
            return (
              <g key={`cum-${r.id || i}`} style={{ pointerEvents: 'none' }}>
                <circle cx={xCenter} cy={py} r="4.8" fill="var(--viz-optimal)" stroke="var(--viz-bg)" strokeWidth="1.5" />
                <text
                  x={xCenter}
                  y={pctY}
                  fill="var(--viz-optimal)"
                  fontSize="10"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {r.cumPct.toFixed(0)}%
                </text>
              </g>
            );
          })}
      </g>
    );
  };

  const metrics = [
    { label: 'TOTAL', value: `${formatVizNumber(pareto.total, formatConfig)} ${units}`, highlight: true },
    { label: 'CATEGORIES', value: `${pareto.rows.length}` },
    {
      label: 'VITAL FEW',
      value: `${pareto.vitalFewCount}/${pareto.rows.length} (${pareto.vitalFewPct.toFixed(1)}%)`,
    },
    ...(pareto.topCategory
      ? [{ label: 'TOP CAUSE', value: `${pareto.topCategory.category} (${pareto.topCategory.sharePct.toFixed(1)}%)` }]
      : []),
  ];

  const legendItems = [
    { label: 'Vital Few (≤ 80% Cumulative)', color: 'var(--viz-series-1)' },
    { label: 'Useful Many (> 80% Tail)', color: 'var(--viz-series-2)' },
    { label: 'Cumulative % Curve', color: 'var(--viz-optimal)', circle: true },
    ...(show80Cutoff ? [{ label: '80% Pareto Cutoff', color: 'var(--viz-critical)', dashed: true }] : []),
  ];

  const configData = {
    problem,
    units,
    show80Cutoff,
    items,
  };

  return (
    <VisualEditorLayout
      controlsTitle="CHECK SHEET & PARETO"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError || (pareto.total === 0 ? 'Add at least one non-zero Check Sheet tally to build the Pareto curve.' : '')}
      controlsContent={
        <>
          <div className="visual-control-group">
            <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
              <span>CHART TITLE</span>
              <input
                type="text"
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className="pill-input"
                style={{ width: '100%' }}
              />
            </label>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <label className="visual-control-label" style={{ flex: 1 }}>
                <span>UNITS</span>
                <input
                  type="text"
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  className="pill-input"
                  style={{ width: '82px' }}
                />
              </label>
              <label className="visual-control-label" style={{ gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={show80Cutoff}
                  onChange={(e) => setShow80Cutoff(e.target.checked)}
                />
                <span>80% LINE</span>
              </label>
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>CHECK SHEET TALLIES (TOTAL: {pareto.total})</span>
              {items.length < 14 && (
                <button
                  type="button"
                  onClick={addCategory}
                  className="pill-button"
                  style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                >
                  + CATEGORY
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px', overflowY: 'auto', paddingRight: '2px' }}>
              {items.map((item, idx) => (
                <div key={item.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="text"
                    value={item.category}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it) => (it.id === item.id ? { ...it, category: e.target.value } : it))
                      )
                    }
                    className="pill-input"
                    style={{ flex: 1, minWidth: '80px', fontSize: '0.76rem', padding: '4px 6px' }}
                    aria-label={`Category ${idx + 1} name`}
                  />
                  <button
                    type="button"
                    onClick={() => adjustCount(item.id, -1)}
                    className="pill-button"
                    style={{ fontSize: '0.74rem', padding: '3px 7px', minWidth: '28px' }}
                    title="Decrement tally (-1)"
                    aria-label={`Decrement ${item.category}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={item.count}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, count: val } : it)));
                    }}
                    className="pill-input"
                    style={{ width: '58px', fontSize: '0.76rem', padding: '4px 5px', textAlign: 'center' }}
                    aria-label={`${item.category} count`}
                  />
                  <button
                    type="button"
                    onClick={() => adjustCount(item.id, 1)}
                    className="pill-button is-active"
                    style={{ fontSize: '0.74rem', padding: '3px 8px', minWidth: '32px' }}
                    title="Add check sheet tally (+1)"
                    aria-label={`Tally +1 for ${item.category}`}
                  >
                    +1
                  </button>
                  {items.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeCategory(item.id)}
                      className="row-del-btn"
                      style={{ padding: '3px 6px', fontSize: '0.72rem' }}
                      title="Remove category"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="PARETO & CHECK SHEET"
          moduleId="pareto-chart"
          exportPrefix="pareto_check_sheet"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={pareto.total > 0 ? `${pareto.vitalFewCount} VITAL FEW` : 'EMPTY TALLY'}
          statusVariant={pareto.total > 0 ? 'optimal' : 'warning'}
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

export default ParetoChartVisual;
