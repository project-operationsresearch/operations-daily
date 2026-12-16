import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const RATINGS = ['A', 'E', 'I', 'O', 'U', 'X'];
const RATING_META = {
  A: { label: 'Absolutely Necessary', color: 'var(--viz-rel-a)' },
  E: { label: 'Especially Important', color: 'var(--viz-rel-e)' },
  I: { label: 'Important', color: 'var(--viz-rel-i)' },
  O: { label: 'Ordinary Closeness', color: 'var(--viz-rel-o)' },
  U: { label: 'Unimportant', color: 'var(--viz-rel-u)' },
  X: { label: 'Undesirable', color: 'var(--viz-rel-x)' },
};

const DEFAULT_REASONS = [
  { code: 1, text: 'Material flow / high transport volume' },
  { code: 2, text: 'Shared personnel / supervision' },
  { code: 3, text: 'Common equipment / utilities' },
  { code: 4, text: 'Noise, dust, or safety separation' },
  { code: 5, text: 'Paperwork / quality inspection link' },
];

const PRESETS = [
  {
    id: 'machine_shop_rel',
    label: '6-Department Production Plant REL Chart',
    departments: ['Receiving', 'Machining', 'Welding', 'Painting', 'Assembly', 'Shipping'],
    pairs: {
      '0-1': { rating: 'A', reason: '1' },
      '0-2': { rating: 'I', reason: '1' },
      '0-3': { rating: 'U', reason: '' },
      '0-4': { rating: 'O', reason: '2' },
      '0-5': { rating: 'E', reason: '2,3' },
      '1-2': { rating: 'A', reason: '1' },
      '1-3': { rating: 'X', reason: '4' },
      '1-4': { rating: 'E', reason: '1,2' },
      '1-5': { rating: 'O', reason: '5' },
      '2-3': { rating: 'E', reason: '1' },
      '2-4': { rating: 'I', reason: '1' },
      '2-5': { rating: 'U', reason: '' },
      '3-4': { rating: 'A', reason: '1' },
      '3-5': { rating: 'X', reason: '4' },
      '4-5': { rating: 'A', reason: '1,5' },
    },
  },
];

const RelChartVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [departments, setDepartments] = useState(PRESETS[0].departments);
  const [pairs, setPairs] = useState(PRESETS[0].pairs);
  const [reasons, setReasons] = useState(DEFAULT_REASONS);
  const [activeBrush, setActiveBrush] = useState('CYCLE'); // 'CYCLE' | 'A'..'X'
  const [activeReason, setActiveReason] = useState('1');
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setDepartments([...p.departments]);
    setPairs({ ...p.pairs });
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    const next = {};
    for (let i = 0; i < departments.length; i++) {
      for (let j = i + 1; j < departments.length; j++) {
        const r = RATINGS[Math.floor(Math.random() * RATINGS.length)];
        next[`${i}-${j}`] = {
          rating: r,
          reason: r === 'U' ? '' : String(Math.floor(Math.random() * 5) + 1),
        };
      }
    }
    setPairs(next);
  };

  const handleCellClick = (i, j) => {
    const key = `${i}-${j}`;
    setPairs((prev) => {
      const cur = prev[key] || { rating: 'U', reason: '' };
      let nextRating;
      if (activeBrush === 'CYCLE') {
        const idx = RATINGS.indexOf(cur.rating);
        nextRating = RATINGS[(idx + 1) % RATINGS.length];
      } else {
        nextRating = activeBrush;
      }
      return {
        ...prev,
        [key]: {
          rating: nextRating,
          reason: nextRating === 'U' ? '' : activeReason,
        },
      };
    });
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && Array.isArray(cfg.departments) && cfg.pairs) {
      setDepartments(cfg.departments);
      setPairs(cfg.pairs);
      if (Array.isArray(cfg.reasons)) setReasons(cfg.reasons);
    } else {
      setImportError('JSON file does not contain valid REL Chart departments & pairs.');
    }
  };

  const counts = useMemo(() => {
    const map = { A: 0, E: 0, I: 0, O: 0, U: 0, X: 0 };
    for (let i = 0; i < departments.length; i++) {
      for (let j = i + 1; j < departments.length; j++) {
        const r = pairs[`${i}-${j}`]?.rating || 'U';
        map[r] = (map[r] || 0) + 1;
      }
    }
    return map;
  }, [departments, pairs]);

  const n = departments.length;
  const rowH = Math.min(54, Math.max(36, 390 / Math.max(3, n)));
  const dx = rowH * 0.68;
  const dy = rowH / 2;
  const leftX = 245;
  const topY = 48;
  const W = Math.max(940, leftX + n * dx + 320);
  const H = Math.max(480, topY + n * rowH + 60);

  const renderSvg = () => (
    <g>
      {/* Department Row Boxes */}
      {departments.map((dept, i) => {
        const y = topY + i * rowH;
        return (
          <g key={`dept-${i}`}>
            <rect
              x="24"
              y={y}
              width={leftX - 30}
              height={rowH - 2}
              rx="4"
              fill="var(--viz-node-bg)"
              stroke="var(--viz-node-border)"
              strokeWidth="1.6"
            />
            <text x="38" y={y + rowH / 2 + 4} fill="var(--text-main)" fontSize="12" fontWeight="800">
              {i + 1}. {dept.slice(0, 18)}
            </text>
          </g>
        );
      })}

      {/* Triangular Diamond Grid */}
      {Array.from({ length: n }, (_, i) =>
        Array.from({ length: n - i - 1 }, (__, offset) => {
          const j = i + 1 + offset;
          const k = j - i; // 1..(n-1)
          const cx = leftX + k * dx;
          const cy = topY + (i + j + 1) * dy - 1;
          const key = `${i}-${j}`;
          const cell = pairs[key] || { rating: 'U', reason: '' };
          const meta = RATING_META[cell.rating] || RATING_META.U;

          const pts = `${cx},${cy - dy} ${cx + dx},${cy} ${cx},${cy + dy} ${cx - dx},${cy}`;

          return (
            <g
              key={key}
              data-no-pan="true"
              style={{ cursor: 'pointer' }}
              onClick={() => handleCellClick(i, j)}
              onMouseEnter={() =>
                setTooltip({
                  x: cx,
                  y: cy - dy,
                  title: `${i + 1}. ${departments[i]} ↔ ${j + 1}. ${departments[j]}`,
                  lines: [
                    `Rating: ${cell.rating} (${meta.label})`,
                    `Reason Code: ${cell.reason || 'None'}`,
                    'Click diamond to update',
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <polygon
                points={pts}
                fill={meta.color}
                fillOpacity={cell.rating === 'U' ? 0.14 : 0.28}
                stroke="var(--viz-node-border)"
                strokeWidth="1.4"
              />
              <line x1={cx - dx * 0.55} y1={cy} x2={cx + dx * 0.55} y2={cy} stroke="var(--viz-node-border)" strokeOpacity="0.4" strokeWidth="1" />
              <text x={cx} y={cy - 4} fill={cell.rating === 'U' ? 'var(--text-dim)' : 'var(--text-main)'} fontSize="11.5" fontWeight="800" textAnchor="middle">
                {cell.rating}
              </text>
              {cell.reason && (
                <text x={cx} y={cy + 12} fill="var(--text-dim)" fontSize="9.5" fontWeight="700" textAnchor="middle">
                  {cell.reason}
                </text>
              )}
            </g>
          );
        })
      )}

      {/* Reason Codes Legend Panel on Right */}
      <g>
        <rect
          x={W - 292}
          y={topY}
          width="272"
          height={44 + reasons.length * 24}
          rx="6"
          fill="var(--viz-surface)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <text x={W - 278} y={topY + 22} fill="var(--text-main)" fontSize="11" fontWeight="800">
          REASON CODES
        </text>
        {reasons.map((r, idx) => (
          <text key={r.code} x={W - 278} y={topY + 46 + idx * 24} fill="var(--text-dim)" fontSize="10">
            {r.code}: {r.text.length > 38 ? `${r.text.slice(0, 36)}…` : r.text}
          </text>
        ))}
      </g>
    </g>
  );

  return (
    <VisualEditorLayout
      controlsTitle="REL CHART CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">DIAMOND CLICK BRUSH</div>
            <div className="visual-action-row">
              <button
                type="button"
                onClick={() => setActiveBrush('CYCLE')}
                className={`viz-toolbar-btn ${activeBrush === 'CYCLE' ? 'is-active' : ''}`}
              >
                CYCLE
              </button>
              {RATINGS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveBrush(r)}
                  className={`viz-toolbar-btn ${activeBrush === r ? 'is-active' : ''}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <label className="visual-control-label" style={{ marginTop: '6px' }}>
              <span>REASON CODE ON CLICK</span>
              <input
                type="text"
                value={activeReason}
                onChange={(e) => setActiveReason(e.target.value)}
                className="pill-input"
                style={{ width: '74px' }}
              />
            </label>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>DEPARTMENTS ({departments.length})</span>
              {departments.length < 10 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => setDepartments((prev) => [...prev, `Dept ${prev.length + 1}`])}
                >
                  + ADD
                </button>
              )}
            </div>
            {departments.map((d, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', width: '20px' }}>{idx + 1}.</span>
                <input
                  type="text"
                  value={d}
                  onChange={(e) =>
                    setDepartments((prev) => prev.map((it, i) => (i === idx ? e.target.value : it)))
                  }
                  className="pill-input"
                  style={{ flex: 1, fontSize: '0.76rem' }}
                />
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={departments.length <= 3}
                  onClick={() => setDepartments((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="MUTHER ACTIVITY RELATIONSHIP (REL) CHART — CLICK DIAMONDS TO EDIT"
          moduleId="rel-chart"
          exportPrefix="pod_rel_chart"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={`${departments.length} DEPTS · ${counts.A}A / ${counts.E}E / ${counts.X}X`}
          statusVariant="optimal"
          tooltip={tooltip}
          showGridToggle={false}
          metrics={RATINGS.map((r) => ({ label: r, value: counts[r] }))}
          configData={{ departments, pairs, reasons }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={RATINGS.map((r) => ({ label: `${r}: ${RATING_META[r].label}`, color: RATING_META[r].color }))}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default RelChartVisual;
