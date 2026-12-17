import React, { useState, useMemo, useRef } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { layoutLayeredDAG } from '../../../services/visual/graphLayoutEngine';
import { formatVizNumber, computeNiceTicks, createLinearScale } from '../../../services/visual/chartScaleUtils';
import { solveScheduling } from '../../../services/specialSolversEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'software_launch',
    label: 'Software Release Network (8 Activities)',
    tasks: [
      { task: 'A', optTime: 2, likelyTime: 3, pessTime: 4, predecessor: '' },
      { task: 'B', optTime: 3, likelyTime: 4, pessTime: 5, predecessor: 'A' },
      { task: 'C', optTime: 2, likelyTime: 2, pessTime: 2, predecessor: 'A' },
      { task: 'D', optTime: 4, likelyTime: 5, pessTime: 6, predecessor: 'B' },
      { task: 'E', optTime: 3, likelyTime: 5, pessTime: 7, predecessor: 'B,C' },
      { task: 'F', optTime: 2, likelyTime: 3, pessTime: 4, predecessor: 'C' },
      { task: 'G', optTime: 2, likelyTime: 2, pessTime: 2, predecessor: 'D,E' },
      { task: 'H', optTime: 1, likelyTime: 2, pessTime: 3, predecessor: 'F,G' },
    ],
  },
  {
    id: 'construction_cpm',
    label: 'Plant Construction CPM (6 Activities)',
    tasks: [
      { task: 'A', optTime: 4, likelyTime: 4, pessTime: 4, predecessor: '' },
      { task: 'B', optTime: 3, likelyTime: 3, pessTime: 3, predecessor: '' },
      { task: 'C', optTime: 5, likelyTime: 5, pessTime: 5, predecessor: 'A' },
      { task: 'D', optTime: 6, likelyTime: 6, pessTime: 6, predecessor: 'A,B' },
      { task: 'E', optTime: 2, likelyTime: 2, pessTime: 2, predecessor: 'C' },
      { task: 'F', optTime: 4, likelyTime: 4, pessTime: 4, predecessor: 'D,E' },
    ],
  },
];

const PertCpmVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [tasks, setTasks] = useState(PRESETS[0].tasks);
  const [viewMode, setViewMode] = useState('AON'); // 'AON' | 'GANTT'
  const [dragOverrides, setDragOverrides] = useState({});
  const dragRef = useRef({ id: null, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setTasks(p.tasks.map((t) => ({ ...t })));
    setDragOverrides({});
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    setDragOverrides({});
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    const codes = ['A', 'B', 'C', 'D', 'E', 'F'];
    const next = codes.map((code, idx) => {
      const m = rnd(2, 7);
      const a = Math.max(1, m - rnd(0, 2));
      const b = m + rnd(0, 3);
      let pred = '';
      if (idx === 1 || idx === 2) pred = 'A';
      else if (idx === 3) pred = 'B';
      else if (idx === 4) pred = 'B,C';
      else if (idx === 5) pred = 'D,E';
      return { task: code, optTime: a, likelyTime: m, pessTime: b, predecessor: pred };
    });
    setTasks(next);
  };

  const lockout = useMemo(
    () => checkMatchesCurrentDailyProblem('PS', { tasks }),
    [tasks]
  );

  const solved = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };
    return solveScheduling({ tasks });
  }, [lockout, tasks]);

  const aonLayout = useMemo(() => {
    if (!solved || solved.error || solved.locked) {
      return { positions: {}, width: 900, height: 520, edges: [] };
    }
    const nodes = (solved.tasks || []).map((t) => ({ id: t.task }));
    const edges = [];
    (solved.tasks || []).forEach((t) => {
      (t.predecessors || []).forEach((p) => {
        edges.push({ from: p, to: t.task });
      });
    });
    const layout = layoutLayeredDAG(nodes, edges, {
      startX: 110,
      startY: 75,
      layerGap: 185,
      nodeGap: 115,
      minHeight: 500,
    });
    return { ...layout, edges };
  }, [solved]);

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG' && Array.isArray(imported.config?.tasks)) {
      setTasks(imported.config.tasks);
      if (imported.config.viewMode) setViewMode(imported.config.viewMode);
      setDragOverrides({});
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.tasks) && p.tasks.length > 0) {
      setTasks(
        p.tasks.map((t) => ({
          task: t.task || t.id || 'A',
          optTime: t.optTime ?? t.duration ?? 1,
          likelyTime: t.likelyTime ?? t.duration ?? 1,
          pessTime: t.pessTime ?? t.duration ?? 1,
          predecessor: Array.isArray(t.predecessors) ? t.predecessors.join(',') : (t.predecessor || ''),
        }))
      );
      setDragOverrides({});
    } else {
      setImportError('JSON file does not contain compatible PERT/CPM tasks.');
    }
  };

  const updateTask = (idx, field, val) => {
    setTasks((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: val } : t)));
  };

  const getNodePos = (id) => dragOverrides[id] || aonLayout.positions[id] || { x: 120, y: 200 };

  const startDragNode = (id, ev) => {
    ev.stopPropagation();
    const pos = getNodePos(id);
    dragRef.current = { id, startX: ev.clientX, startY: ev.clientY, origX: pos.x, origY: pos.y };
  };

  const onMoveCanvas = (ev) => {
    if (!dragRef.current.id) return;
    const dx = ev.clientX - dragRef.current.startX;
    const dy = ev.clientY - dragRef.current.startY;
    setDragOverrides((prev) => ({
      ...prev,
      [dragRef.current.id]: { x: dragRef.current.origX + dx, y: dragRef.current.origY + dy },
    }));
  };

  const stopDragNode = () => {
    dragRef.current.id = null;
  };

  const renderSvg = ({ showGrid }) => {
    if (lockout?.isMatch) {
      return (
        <text x="450" y="260" fill="var(--error-text)" textAnchor="middle" fontSize="15" fontWeight="700">
          ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
        </text>
      );
    }

    if (solved?.error) {
      return (
        <text x="450" y="260" fill="var(--error-text)" textAnchor="middle" fontSize="14" fontWeight="700">
          {solved.error}
        </text>
      );
    }

    if (viewMode === 'GANTT') {
      const W = 900;
      const H = Math.max(480, 110 + (solved.tasks?.length || 1) * 44);
      const PAD = { left: 95, right: 36, top: 44, bottom: 52 };
      const plotW = W - PAD.left - PAD.right;
      const maxT = Math.max(1, solved.projectDuration || 10);
      const xTicks = computeNiceTicks(0, maxT, 8);
      const sx = createLinearScale(0, xTicks.domainMax, PAD.left, PAD.left + plotW);

      return (
        <g>
          <defs>
            <pattern id="gantt-float-hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--viz-series-2)" strokeWidth="2.5" strokeOpacity="0.65" />
            </pattern>
          </defs>

          {showGrid &&
            xTicks.ticks.map((t) => (
              <line key={`gt-${t}`} x1={sx(t)} y1={PAD.top} x2={sx(t)} y2={H - PAD.bottom} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}

          {/* Project Duration Horizon Line */}
          <line
            x1={sx(solved.projectDuration)}
            y1={PAD.top - 10}
            x2={sx(solved.projectDuration)}
            y2={H - PAD.bottom}
            stroke="var(--viz-critical)"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <SvgMathText
            text={`T* = ${formatVizNumber(solved.projectDuration, formatConfig)}`}
            x={sx(solved.projectDuration)}
            y={PAD.top - 22}
            fill="var(--viz-critical)"
            fontSize={12}
            fontWeight={800}
          />

          {(solved.tasks || []).map((t, idx) => {
            const y = PAD.top + idx * 42 + 12;
            const barX = sx(t.es);
            const barW = Math.max(4, sx(t.ef) - sx(t.es));
            const floatW = Math.max(0, sx(t.lf) - sx(t.ef));
            const fillColor = t.isCritical ? 'var(--viz-critical)' : 'var(--viz-series-1)';

            return (
              <g
                key={t.task}
                onMouseEnter={() =>
                  setTooltip({
                    x: barX + barW / 2,
                    y,
                    title: `ACTIVITY ${t.task} ${t.isCritical ? '(CRITICAL)' : ''}`,
                    lines: [
                      `Duration t_e = ${formatVizNumber(t.duration, formatConfig)}`,
                      `ES=${formatVizNumber(t.es, formatConfig)}, EF=${formatVizNumber(t.ef, formatConfig)}`,
                      `LS=${formatVizNumber(t.ls, formatConfig)}, LF=${formatVizNumber(t.lf, formatConfig)}`,
                      `Total Float = ${formatVizNumber(t.slack, formatConfig)}`,
                    ],
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              >
                <text x={PAD.left - 14} y={y + 13} fill={t.isCritical ? 'var(--viz-critical)' : 'var(--text-main)'} fontSize="13" fontWeight="800" textAnchor="end">
                  {t.task}
                </text>
                {floatW > 1 && (
                  <rect
                    x={barX + barW}
                    y={y + 3}
                    width={floatW}
                    height={18}
                    rx="2"
                    fill="url(#gantt-float-hatch)"
                    stroke="var(--viz-series-2)"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                )}
                <rect x={barX} y={y} width={barW} height={24} rx="4" fill={fillColor} fillOpacity="0.82" stroke="var(--viz-bg)" strokeWidth="1" />
                <text x={barX + barW / 2} y={y + 15} fill="var(--viz-bg)" fontSize="11" fontWeight="800" textAnchor="middle">
                  {formatVizNumber(t.duration, formatConfig)}
                </text>
              </g>
            );
          })}

          <line x1={PAD.left} y1={H - PAD.bottom} x2={PAD.left + plotW} y2={H - PAD.bottom} stroke="var(--viz-axis)" strokeWidth="2" />
          {xTicks.ticks.map((t) => (
            <text key={`tx-${t}`} x={sx(t)} y={H - PAD.bottom + 18} fill="var(--viz-axis-label)" fontSize="11" textAnchor="middle">
              {formatVizNumber(t, formatConfig)}
            </text>
          ))}
          <text x={PAD.left + plotW / 2} y={H - 12} fill="var(--viz-axis)" fontSize="12" fontWeight="800" textAnchor="middle">
            PROJECT TIME HORIZON
          </text>
        </g>
      );
    }

    // 6-box AON Flowchart
    const BOX_W = 128;
    const BOX_H = 62;
    const taskLookup = new Map((solved.tasks || []).map((t) => [t.task, t]));

    return (
      <g onPointerMove={onMoveCanvas} onPointerUp={stopDragNode} onPointerLeave={stopDragNode}>
        <defs>
          <marker id="pert-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-edge-default)" />
          </marker>
          <marker id="pert-arrow-crit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-critical)" />
          </marker>
        </defs>

        {showGrid && (
          <g>
            {Array.from({ length: 16 }, (_, i) => (
              <line key={`vg-${i}`} x1={i * 60} y1="0" x2={i * 60} y2={aonLayout.height} stroke="var(--viz-grid-minor)" strokeWidth="1" />
            ))}
            {Array.from({ length: 10 }, (_, i) => (
              <line key={`hg-${i}`} x1="0" y1={i * 60} x2={aonLayout.width} y2={i * 60} stroke="var(--viz-grid-minor)" strokeWidth="1" />
            ))}
          </g>
        )}

        {/* Edges */}
        {aonLayout.edges.map((e, i) => {
          const p1 = getNodePos(e.from);
          const p2 = getNodePos(e.to);
          const t1 = taskLookup.get(e.from);
          const t2 = taskLookup.get(e.to);
          const isCritEdge = t1?.isCritical && t2?.isCritical && Math.abs((t1.ef ?? 0) - (t2.es ?? 0)) < 1e-6;
          const x1 = p1.x + BOX_W / 2;
          const y1 = p1.y;
          const x2 = p2.x - BOX_W / 2;
          const y2 = p2.y;
          const midX = (x1 + x2) / 2;
          return (
            <path
              key={`pe-${i}`}
              d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
              fill="none"
              stroke={isCritEdge ? 'var(--viz-critical)' : 'var(--viz-edge-default)'}
              strokeWidth={isCritEdge ? 2.8 : 1.8}
              markerEnd={isCritEdge ? 'url(#pert-arrow-crit)' : 'url(#pert-arrow)'}
            />
          );
        })}

        {/* 6-Compartment AON Activity Boxes */}
        {(solved.tasks || []).map((t) => {
          const pos = getNodePos(t.task);
          const x0 = pos.x - BOX_W / 2;
          const y0 = pos.y - BOX_H / 2;
          const borderCol = t.isCritical ? 'var(--viz-critical)' : 'var(--viz-node-border)';

          return (
            <g
              key={t.task}
              data-no-pan="true"
              style={{ cursor: 'grab' }}
              onPointerDown={(ev) => startDragNode(t.task, ev)}
              onMouseEnter={() =>
                setTooltip({
                  x: pos.x,
                  y: y0,
                  title: `ACTIVITY ${t.task} ${t.isCritical ? '★ CRITICAL' : ''}`,
                  lines: [
                    `t_e = ${formatVizNumber(t.duration, formatConfig)} · σ² = ${formatVizNumber(t.variance, formatConfig)}`,
                    `ES=${formatVizNumber(t.es, formatConfig)} | EF=${formatVizNumber(t.ef, formatConfig)}`,
                    `LS=${formatVizNumber(t.ls, formatConfig)} | LF=${formatVizNumber(t.lf, formatConfig)} | TF=${formatVizNumber(t.slack, formatConfig)}`,
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={x0}
                y={y0}
                width={BOX_W}
                height={BOX_H}
                rx="6"
                fill="var(--viz-node-bg)"
                stroke={borderCol}
                strokeWidth={t.isCritical ? 2.6 : 1.8}
              />
              {/* Horizontal & Vertical Compartment Dividers */}
              <line x1={x0} y1={pos.y} x2={x0 + BOX_W} y2={pos.y} stroke={borderCol} strokeWidth="1" strokeOpacity="0.6" />
              <line x1={x0 + 38} y1={y0} x2={x0 + 38} y2={y0 + BOX_H} stroke={borderCol} strokeWidth="1" strokeOpacity="0.6" />
              <line x1={x0 + BOX_W - 38} y1={y0} x2={x0 + BOX_W - 38} y2={y0 + BOX_H} stroke={borderCol} strokeWidth="1" strokeOpacity="0.6" />

              {/* Top row: ES | ID (dur) | EF */}
              <text x={x0 + 19} y={y0 + 19} fill="var(--text-dim)" fontSize="10.5" textAnchor="middle">
                {formatVizNumber(t.es, formatConfig)}
              </text>
              <text x={pos.x} y={y0 + 19} fill={t.isCritical ? 'var(--viz-critical)' : 'var(--text-main)'} fontSize="12" fontWeight="800" textAnchor="middle">
                {t.task} ({formatVizNumber(t.duration, formatConfig)})
              </text>
              <text x={x0 + BOX_W - 19} y={y0 + 19} fill="var(--text-dim)" fontSize="10.5" textAnchor="middle">
                {formatVizNumber(t.ef, formatConfig)}
              </text>

              {/* Bottom row: LS | Slack | LF */}
              <text x={x0 + 19} y={y0 + 48} fill="var(--text-dim)" fontSize="10.5" textAnchor="middle">
                {formatVizNumber(t.ls, formatConfig)}
              </text>
              <text x={pos.x} y={y0 + 48} fill={t.isCritical ? 'var(--viz-critical)' : 'var(--viz-series-2)'} fontSize="10.5" fontWeight="700" textAnchor="middle">
                TF={formatVizNumber(t.slack, formatConfig)}
              </text>
              <text x={x0 + BOX_W - 19} y={y0 + 48} fill="var(--text-dim)" fontSize="10.5" textAnchor="middle">
                {formatVizNumber(t.lf, formatConfig)}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="PERT / CPM ACTIVITIES"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError || (solved?.error ? solved.error : '')}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">DIAGRAM VIEW</div>
            <div className="visual-action-row">
              <button type="button" onClick={() => setViewMode('AON')} className={`viz-toolbar-btn ${viewMode === 'AON' ? 'is-active' : ''}`}>
                AON FLOWCHART
              </button>
              <button type="button" onClick={() => setViewMode('GANTT')} className={`viz-toolbar-btn ${viewMode === 'GANTT' ? 'is-active' : ''}`}>
                GANTT + FLOAT
              </button>
              {viewMode === 'AON' && Object.keys(dragOverrides).length > 0 && (
                <button type="button" onClick={() => setDragOverrides({})} className="viz-toolbar-btn">
                  RESET LAYOUT
                </button>
              )}
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>ACTIVITIES ({tasks.length})</span>
              {tasks.length < 12 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => {
                    const nextChar = String.fromCharCode(65 + tasks.length);
                    setTasks((prev) => [
                      ...prev,
                      { task: nextChar, optTime: 2, likelyTime: 3, pessTime: 4, predecessor: prev[prev.length - 1]?.task || '' },
                    ]);
                  }}
                >
                  + ADD
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 50px 24px', gap: '3px', fontSize: '0.68rem', color: 'var(--text-dim)', fontWeight: 700 }}>
              <span>ID</span><span>a</span><span>m</span><span>b</span><span>PRED</span><span />
            </div>
            {tasks.map((t, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 50px 24px', gap: '3px', alignItems: 'center' }}>
                <input type="text" value={t.task} onChange={(e) => updateTask(idx, 'task', e.target.value.toUpperCase())} className="pill-input" />
                <input type="number" step="any" value={t.optTime} onChange={(e) => updateTask(idx, 'optTime', e.target.value)} className="pill-input" />
                <input type="number" step="any" value={t.likelyTime} onChange={(e) => updateTask(idx, 'likelyTime', e.target.value)} className="pill-input" />
                <input type="number" step="any" value={t.pessTime} onChange={(e) => updateTask(idx, 'pessTime', e.target.value)} className="pill-input" />
                <input type="text" value={t.predecessor} placeholder="A,B" onChange={(e) => updateTask(idx, 'predecessor', e.target.value.toUpperCase())} className="pill-input" />
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={tasks.length <= 2}
                  onClick={() => setTasks((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ padding: '3px 5px' }}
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
          title={`PERT / CPM ${viewMode === 'AON' ? '6-BOX AON NETWORK' : 'SCHEDULE GANTT CHART'}`}
          moduleId="pert-cpm"
          exportPrefix={`pod_pert_cpm_${viewMode.toLowerCase()}`}
          viewBoxWidth={viewMode === 'AON' ? aonLayout.width : 900}
          viewBoxHeight={viewMode === 'AON' ? aonLayout.height : Math.max(480, 110 + (solved?.tasks?.length || 1) * 44)}
          statusBadge={
            lockout?.isMatch
              ? 'LOCKED'
              : solved?.error
                ? 'INVALID GRAPH'
                : `T* = ${formatVizNumber(solved?.projectDuration, formatConfig)}`
          }
          statusVariant={lockout?.isMatch || solved?.error ? 'error' : 'optimal'}
          tooltip={tooltip}
          metrics={
            !lockout?.isMatch && !solved?.error
              ? [
                  { label: 'Duration T*', value: formatVizNumber(solved.projectDuration, formatConfig), highlight: true },
                  { label: 'Critical Path', value: (solved.criticalPath || []).join(' → '), highlight: true },
                  { label: 'σ_project', value: formatVizNumber(solved.standardDeviation, formatConfig) },
                ]
              : []
          }
          configData={{ tasks, viewMode }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Critical Activity / Path', color: 'var(--viz-critical)' },
            { label: 'Non-Critical Activity', color: 'var(--viz-node-border)' },
            ...(viewMode === 'GANTT' ? [{ label: 'Total Float (Slack)', color: 'var(--viz-series-2)', dashed: true }] : []),
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default PertCpmVisual;
