import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const PRESETS = [
  {
    id: 'tree_changeover',
    label: 'Tree: Reduce Changeover Time (SMED)',
    mode: 'TREE',
    problem: 'Cut Changeover Time by 50%',
    nodes: [
      { id: 'r1', parentId: null, text: 'Cut Changeover Time 50%', kind: 'GOAL', status: 'FEASIBLE' },
      { id: 'm1', parentId: 'r1', text: 'Externalize Setup Tasks', kind: 'PRIMARY', status: 'FEASIBLE' },
      { id: 'm2', parentId: 'r1', text: 'Streamline Internal Tasks', kind: 'PRIMARY', status: 'FEASIBLE' },
      { id: 'm3', parentId: 'r1', text: 'Standardize Tools & Staging', kind: 'PRIMARY', status: 'FEASIBLE' },
      { id: 'a1', parentId: 'm1', text: 'Pre-stage dies on shadow cart', kind: 'ACTION', status: 'FEASIBLE' },
      { id: 'a2', parentId: 'm1', text: 'Pre-heat molds offline', kind: 'ACTION', status: 'FEASIBLE' },
      { id: 'a3', parentId: 'm2', text: 'Replace bolts with quick clamps', kind: 'ACTION', status: 'FEASIBLE' },
      { id: 'a4', parentId: 'm2', text: 'Eliminate trial-piece shimming', kind: 'ACTION', status: 'FEASIBLE' },
      { id: 'a5', parentId: 'm3', text: 'Color-code torque wrenches', kind: 'ACTION', status: 'FEASIBLE' },
      { id: 'a6', parentId: 'm3', text: 'Run two-person pit-stop SOP', kind: 'ACTION', status: 'FEASIBLE' },
    ],
  },
  {
    id: 'pdpc_line_launch',
    label: 'PDPC: New Assembly Line Launch',
    mode: 'PDPC',
    problem: 'New Assembly Line Launch Plan',
    nodes: [
      { id: 'g1', parentId: null, text: 'Launch Assembly Line 4', kind: 'GOAL', status: 'FEASIBLE' },
      { id: 's1', parentId: 'g1', text: 'Equipment Commissioning', kind: 'STEP', status: 'FEASIBLE' },
      { id: 's2', parentId: 'g1', text: 'Operator Readiness', kind: 'STEP', status: 'FEASIBLE' },
      { id: 'rk1', parentId: 's1', text: 'Vision camera calibration drift', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'rk2', parentId: 's1', text: 'Vendor PLC software delay', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'rk3', parentId: 's2', text: 'High cycle-time variance', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'cm1', parentId: 'rk1', text: 'Auto golden-sample check', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm2', parentId: 'rk1', text: 'Add 100% manual inspection', kind: 'COUNTERMEASURE', status: 'INFEASIBLE' },
      { id: 'cm3', parentId: 'rk2', text: 'Run parallel offline simulator', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm4', parentId: 'rk3', text: 'Pair rookies with lead trainers', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm5', parentId: 'rk3', text: 'Skip quality gates at ramp', kind: 'COUNTERMEASURE', status: 'INFEASIBLE' },
    ],
  },
  {
    id: 'pdpc_wms_cutover',
    label: 'PDPC: Warehouse WMS Cutover',
    mode: 'PDPC',
    problem: 'Zero-Downtime WMS Cutover',
    nodes: [
      { id: 'g1', parentId: null, text: 'Go Live With New WMS', kind: 'GOAL', status: 'FEASIBLE' },
      { id: 's1', parentId: 'g1', text: 'Data Migration & Sync', kind: 'STEP', status: 'FEASIBLE' },
      { id: 's2', parentId: 'g1', text: 'Pick/Pack Floor Cutover', kind: 'STEP', status: 'FEASIBLE' },
      { id: 'rk1', parentId: 's1', text: 'SKU count mismatch at freeze', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'rk2', parentId: 's2', text: 'RF scanner Wi-Fi dead zones', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'rk3', parentId: 's2', text: 'Carrier label print failure', kind: 'RISK', status: 'FEASIBLE' },
      { id: 'cm1', parentId: 'rk1', text: 'Run dry-run cycle reconciliation', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm2', parentId: 'rk1', text: 'Delay cutover indefinitely', kind: 'COUNTERMEASURE', status: 'INFEASIBLE' },
      { id: 'cm3', parentId: 'rk2', text: 'Deploy mobile mesh backup APs', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm4', parentId: 'rk3', text: 'Pre-stage fallback thermal printer', kind: 'COUNTERMEASURE', status: 'FEASIBLE' },
      { id: 'cm5', parentId: 'rk3', text: 'Handwrite shipping barcodes', kind: 'COUNTERMEASURE', status: 'INFEASIBLE' },
    ],
  },
];

function cloneNodes(nodes) {
  return (nodes || []).map((n, i) => ({
    id: String(n.id || `nd_${i + 1}`),
    parentId: n.parentId ? String(n.parentId) : null,
    text: String(n.text || 'Node'),
    kind: String(n.kind || (n.parentId ? 'ACTION' : 'GOAL')),
    status: n.status === 'INFEASIBLE' ? 'INFEASIBLE' : 'FEASIBLE',
  }));
}

function wrapTextLines(text, maxChars = 22, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['—'];
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!current) {
      current = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
    } else if (`${current} ${w}`.length <= maxChars) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        lines.push(rest.length > maxChars ? `${rest.slice(0, maxChars - 1)}…` : rest);
        return lines;
      }
      current = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function getNextChildKind(parentKind, mode) {
  if (mode === 'TREE') {
    if (parentKind === 'GOAL') return 'PRIMARY';
    if (parentKind === 'PRIMARY') return 'SECONDARY';
    return 'ACTION';
  }
  if (parentKind === 'GOAL') return 'STEP';
  if (parentKind === 'STEP') return 'RISK';
  return 'COUNTERMEASURE';
}

function getNodeVisualStyle(node) {
  if (node.kind === 'GOAL') {
    return { stroke: 'var(--viz-optimal)', badge: 'GOAL', dash: undefined };
  }
  if (node.kind === 'RISK') {
    return { stroke: 'var(--viz-warning)', badge: '⚠ WHAT-IF RISK', dash: '6 4' };
  }
  if (node.kind === 'COUNTERMEASURE') {
    if (node.status === 'INFEASIBLE') {
      return { stroke: 'var(--viz-critical)', badge: '✕ INFEASIBLE (X)', dash: '4 3' };
    }
    return { stroke: 'var(--viz-series-1)', badge: '○ FEASIBLE (O)', dash: undefined };
  }
  if (node.kind === 'PRIMARY' || node.kind === 'STEP') {
    return { stroke: 'var(--viz-series-2)', badge: node.kind, dash: undefined };
  }
  if (node.kind === 'SECONDARY') {
    return { stroke: 'var(--viz-series-5)', badge: 'SECONDARY', dash: undefined };
  }
  return { stroke: 'var(--viz-series-1)', badge: 'ACTION', dash: undefined };
}

const TreePdpcVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState(PRESETS[0].mode);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [nodes, setNodes] = useState(() => cloneNodes(PRESETS[0].nodes));
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setProblem(p.problem);
    setNodes(cloneNodes(p.nodes));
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
    if (!cfg || !Array.isArray(cfg.nodes) || cfg.nodes.length < 1) {
      setImportError('JSON file does not contain valid Tree / PDPC nodes.');
      return;
    }
    if (cfg.mode === 'TREE' || cfg.mode === 'PDPC') setMode(cfg.mode);
    if (typeof cfg.problem === 'string' && cfg.problem.trim()) setProblem(cfg.problem);
    setNodes(cloneNodes(cfg.nodes));
  };

  const addChildNode = (parent) => {
    if (nodes.length >= 28) return;
    const childKind = getNextChildKind(parent.kind, mode);
    const labelMap = {
      PRIMARY: 'New Primary Means',
      SECONDARY: 'New Sub-Means',
      ACTION: 'New Action Step',
      STEP: 'New Process Step',
      RISK: 'New Failure Risk',
      COUNTERMEASURE: 'New Countermeasure',
    };
    const newNode = {
      id: `nd_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      parentId: parent.id,
      text: labelMap[childKind] || 'New Node',
      kind: childKind,
      status: 'FEASIBLE',
    };
    setNodes((prev) => [...prev, newNode]);
  };

  const updateNodeText = (id, text) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, text } : n)));
  };

  const toggleNodeStatus = (id) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, status: n.status === 'INFEASIBLE' ? 'FEASIBLE' : 'INFEASIBLE' }
          : n
      )
    );
  };

  const removeNodeCascade = (targetId) => {
    setNodes((prev) => {
      const toRemove = new Set([targetId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < prev.length; i++) {
          const n = prev[i];
          if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
            toRemove.add(n.id);
            changed = true;
          }
        }
      }
      return prev.filter((n) => !toRemove.has(n.id));
    });
  };

  const treeLayout = useMemo(() => {
    const byId = {};
    const childrenMap = {};
    for (let i = 0; i < nodes.length; i++) {
      byId[nodes[i].id] = nodes[i];
      childrenMap[nodes[i].id] = [];
    }
    const roots = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.parentId && byId[n.parentId]) {
        childrenMap[n.parentId].push(n);
      } else {
        roots.push(n);
      }
    }

    const boxW = 192;
    const boxH = 66;
    const colGap = 58;
    const rowGap = 20;
    const padX = 36;
    const topPad = 76;

    const positioned = [];
    const posMap = {};
    const dfsOrder = [];
    let nextSlot = 0;
    let maxDepth = 0;

    function visit(node, depth) {
      if (depth > maxDepth) maxDepth = depth;
      dfsOrder.push({ node, depth });
      const kids = childrenMap[node.id] || [];
      let yCenter;
      if (kids.length === 0) {
        yCenter = topPad + nextSlot * (boxH + rowGap) + boxH / 2;
        nextSlot += 1;
      } else {
        const kidYs = [];
        for (let i = 0; i < kids.length; i++) {
          kidYs.push(visit(kids[i], depth + 1));
        }
        yCenter = (kidYs[0] + kidYs[kidYs.length - 1]) / 2;
      }
      const xLeft = padX + depth * (boxW + colGap);
      const item = {
        ...node,
        depth,
        x: xLeft,
        y: yCenter - boxH / 2,
        w: boxW,
        h: boxH,
        cy: yCenter,
      };
      positioned.push(item);
      posMap[node.id] = item;
      return yCenter;
    }

    for (let i = 0; i < roots.length; i++) {
      visit(roots[i], 0);
    }

    const W = Math.max(920, padX * 2 + (maxDepth + 1) * boxW + maxDepth * colGap);
    const H = Math.max(460, topPad + Math.max(1, nextSlot) * (boxH + rowGap) + 34);

    let riskCount = 0;
    let feasibleCount = 0;
    let infeasibleCount = 0;
    const edges = [];
    for (let i = 0; i < positioned.length; i++) {
      const n = positioned[i];
      if (n.kind === 'RISK') riskCount += 1;
      if (n.kind === 'COUNTERMEASURE') {
        if (n.status === 'INFEASIBLE') infeasibleCount += 1;
        else feasibleCount += 1;
      }
      if (n.parentId && posMap[n.parentId]) {
        edges.push({ from: posMap[n.parentId], to: n });
      }
    }

    return {
      W,
      H,
      positioned,
      edges,
      dfsOrder,
      depth: maxDepth + 1,
      riskCount,
      feasibleCount,
      infeasibleCount,
    };
  }, [nodes]);

  const renderSvg = (showGrid) => (
    <g>
      {showGrid && (
        <g opacity="0.2">
          {Array.from({ length: Math.ceil(treeLayout.W / 40) }).map((_, i) => (
            <line key={`tgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={treeLayout.H} stroke="var(--viz-grid-major)" strokeWidth="1" />
          ))}
          {Array.from({ length: Math.ceil(treeLayout.H / 40) }).map((_, i) => (
            <line key={`tgy-${i}`} x1="0" y1={i * 40} x2={treeLayout.W} y2={i * 40} stroke="var(--viz-grid-major)" strokeWidth="1" />
          ))}
        </g>
      )}

      {/* Title */}
      <text
        x={treeLayout.W / 2}
        y="32"
        fill="var(--text-main)"
        fontFamily="Orbitron, monospace"
        fontSize="16"
        fontWeight="800"
        textAnchor="middle"
        letterSpacing="1.2"
      >
        {problem.toUpperCase()}
      </text>
      <text x={treeLayout.W / 2} y="50" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
        {mode === 'TREE'
          ? `TREE DIAGRAM · ${nodes.length} NODES · ${treeLayout.depth} LEVELS`
          : `PDPC CONTINGENCY PLAN · ${treeLayout.riskCount} RISKS · ${treeLayout.feasibleCount} FEASIBLE (O) / ${treeLayout.infeasibleCount} INFEASIBLE (X)`}
      </text>

      {/* Smooth cubic Bezier connectors */}
      {treeLayout.edges.map((e, i) => {
        const x1 = e.from.x + e.from.w;
        const y1 = e.from.cy;
        const x2 = e.to.x;
        const y2 = e.to.cy;
        const mx = (x1 + x2) / 2;
        const childStyle = getNodeVisualStyle(e.to);
        return (
          <path
            key={`edge-${i}`}
            d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
            fill="none"
            stroke={e.to.kind === 'RISK' || e.to.kind === 'COUNTERMEASURE' ? childStyle.stroke : 'var(--viz-edge-default)'}
            strokeWidth="2"
            strokeDasharray={e.to.kind === 'RISK' ? '5 4' : undefined}
            strokeOpacity="0.88"
          />
        );
      })}

      {/* Nodes */}
      {treeLayout.positioned.map((n) => {
        const st = getNodeVisualStyle(n);
        const lines = wrapTextLines(n.text, 24, 2);
        return (
          <g
            key={n.id}
            style={{ cursor: 'pointer' }}
            onMouseMove={(ev) =>
              setTooltip({
                x: ev.clientX,
                y: ev.clientY,
                title: st.badge,
                lines: [
                  n.text,
                  `Level ${n.depth + 1}`,
                  ...(n.kind === 'COUNTERMEASURE' ? [`Feasibility: ${n.status === 'INFEASIBLE' ? 'INFEASIBLE (X)' : 'FEASIBLE (O)'}`] : []),
                ],
              })
            }
            onMouseLeave={() => setTooltip(null)}
          >
            <rect
              x={n.x}
              y={n.y}
              width={n.w}
              height={n.h}
              rx="8"
              fill="var(--viz-node-bg)"
              stroke={st.stroke}
              strokeWidth={n.kind === 'GOAL' ? '2.6' : '2'}
              strokeDasharray={st.dash}
            />
            {/* Top accent label pill */}
            <text
              x={n.x + 10}
              y={n.y + 16}
              fill={st.stroke}
              fontSize="9"
              fontWeight="800"
              letterSpacing="0.5"
            >
              {st.badge}
            </text>
            {lines.map((ln, li) => (
              <text
                key={li}
                x={n.x + 10}
                y={n.y + (lines.length === 1 ? 42 : 34 + li * 15)}
                fill="var(--text-main)"
                fontSize="11.2"
                fontWeight="700"
              >
                {ln}
              </text>
            ))}
          </g>
        );
      })}
    </g>
  );

  const metrics =
    mode === 'TREE'
      ? [
          { label: 'NODES', value: `${nodes.length}`, highlight: true },
          { label: 'DEPTH', value: `${treeLayout.depth} LEVELS` },
        ]
      : [
          { label: 'NODES', value: `${nodes.length}` },
          { label: 'RISKS', value: `${treeLayout.riskCount}` },
          { label: 'FEASIBLE (O)', value: `${treeLayout.feasibleCount}`, highlight: true },
          { label: 'INFEASIBLE (X)', value: `${treeLayout.infeasibleCount}` },
        ];

  const legendItems =
    mode === 'TREE'
      ? [
          { label: 'Goal / Objective', color: 'var(--viz-optimal)' },
          { label: 'Primary Means', color: 'var(--viz-series-2)' },
          { label: 'Secondary / Sub-Means', color: 'var(--viz-series-5)' },
          { label: 'Actionable Step', color: 'var(--viz-series-1)' },
        ]
      : [
          { label: 'Goal / Objective', color: 'var(--viz-optimal)' },
          { label: 'Process Step', color: 'var(--viz-series-2)' },
          { label: 'What-If Failure Risk', color: 'var(--viz-warning)', dashed: true },
          { label: 'Feasible Countermeasure (O)', color: 'var(--viz-series-1)' },
          { label: 'Infeasible Countermeasure (X)', color: 'var(--viz-critical)', dashed: true },
        ];

  const configData = {
    mode,
    problem,
    nodes,
  };

  return (
    <VisualEditorLayout
      controlsTitle="TREE & PDPC EDITOR"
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
                className={`pill-button ${mode === 'TREE' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('TREE');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.74rem', padding: '5px 8px' }}
              >
                TREE
              </button>
              <button
                type="button"
                className={`pill-button ${mode === 'PDPC' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('PDPC');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.74rem', padding: '5px 8px' }}
              >
                PDPC
              </button>
            </div>

            <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', marginTop: '6px' }}>
              <span>DIAGRAM TITLE</span>
              <input
                type="text"
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className="pill-input"
                style={{ width: '100%' }}
              />
            </label>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>HIERARCHY ({nodes.length}/28)</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '390px', overflowY: 'auto', paddingRight: '2px' }}>
              {treeLayout.dfsOrder.map(({ node, depth }) => {
                const st = getNodeVisualStyle(node);
                const nextKind = getNextChildKind(node.kind, mode);
                const addLabel =
                  mode === 'TREE'
                    ? '+ CHILD'
                    : nextKind === 'STEP'
                      ? '+ STEP'
                      : nextKind === 'RISK'
                        ? '+ RISK'
                        : '+ CM';
                return (
                  <div
                    key={node.id}
                    style={{
                      marginLeft: `${Math.min(depth, 3) * 10}px`,
                      padding: '6px',
                      borderRadius: '6px',
                      border: `1px solid ${st.stroke}`,
                      background: 'var(--surface-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                      <span style={{ fontSize: '0.66rem', fontWeight: 800, color: st.stroke }}>
                        {st.badge}
                      </span>
                      <div style={{ display: 'flex', gap: '3px' }}>
                        {node.kind === 'COUNTERMEASURE' && (
                          <button
                            type="button"
                            onClick={() => toggleNodeStatus(node.id)}
                            className="pill-button"
                            style={{ fontSize: '0.66rem', padding: '1px 6px' }}
                            title="Toggle Feasible (O) / Infeasible (X)"
                          >
                            {node.status === 'INFEASIBLE' ? 'SET O' : 'SET X'}
                          </button>
                        )}
                        {nodes.length < 28 && node.kind !== 'COUNTERMEASURE' && depth < 4 && (
                          <button
                            type="button"
                            onClick={() => addChildNode(node)}
                            className="pill-button"
                            style={{ fontSize: '0.66rem', padding: '1px 6px' }}
                            title={`Add ${nextKind}`}
                          >
                            {addLabel}
                          </button>
                        )}
                        {node.parentId && (
                          <button
                            type="button"
                            onClick={() => removeNodeCascade(node.id)}
                            className="row-del-btn"
                            style={{ padding: '1px 5px', fontSize: '0.68rem' }}
                            title="Delete node and descendants"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={node.text}
                      onChange={(e) => updateNodeText(node.id, e.target.value)}
                      className="pill-input"
                      style={{ width: '100%', fontSize: '0.74rem', padding: '3px 6px' }}
                      aria-label={`${node.kind} node text`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title={mode === 'TREE' ? 'TREE DIAGRAM' : 'PDPC CONTINGENCY CHART'}
          moduleId="tree-pdpc"
          exportPrefix={mode === 'TREE' ? 'tree_diagram' : 'pdpc_chart'}
          viewBoxWidth={treeLayout.W}
          viewBoxHeight={treeLayout.H}
          statusBadge={mode === 'TREE' ? `${treeLayout.depth} LEVELS` : `${treeLayout.feasibleCount}O / ${treeLayout.infeasibleCount}X`}
          statusVariant={mode === 'PDPC' && treeLayout.feasibleCount === 0 ? 'warning' : 'optimal'}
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

export default TreePdpcVisual;
