import React, { useState, useMemo, useRef } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { layoutCircularGraph, buildEdgePath } from '../../../services/visual/graphLayoutEngine';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import { solveNetworkFlow, solveShortestPath } from '../../../services/specialSolversEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'classic_maxflow',
    label: 'Max-Flow / Min-Cut Network (6 Nodes)',
    mode: 'MAX_FLOW',
    source: 'S',
    sink: 'T',
    edges: [
      { from: 'S', to: 'A', capacity: 10 },
      { from: 'S', to: 'B', capacity: 8 },
      { from: 'A', to: 'B', capacity: 4 },
      { from: 'A', to: 'C', capacity: 7 },
      { from: 'B', to: 'D', capacity: 9 },
      { from: 'C', to: 'D', capacity: 5 },
      { from: 'C', to: 'T', capacity: 6 },
      { from: 'D', to: 'T', capacity: 11 },
    ],
  },
  {
    id: 'bidirectional_shortest',
    label: 'Shortest Route (Dijkstra Digraph)',
    mode: 'SHORTEST_ROUTE',
    source: 'A',
    sink: 'F',
    edges: [
      { from: 'A', to: 'B', capacity: 4 },
      { from: 'A', to: 'C', capacity: 2 },
      { from: 'B', to: 'C', capacity: 1 },
      { from: 'C', to: 'B', capacity: 3 },
      { from: 'B', to: 'D', capacity: 5 },
      { from: 'C', to: 'D', capacity: 8 },
      { from: 'C', to: 'E', capacity: 10 },
      { from: 'D', to: 'E', capacity: 2 },
      { from: 'D', to: 'F', capacity: 6 },
      { from: 'E', to: 'F', capacity: 3 },
    ],
  },
];

const NetworkFlowVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState('MAX_FLOW'); // 'MAX_FLOW' | 'SHORTEST_ROUTE'
  const [sourceNode, setSourceNode] = useState('S');
  const [sinkNode, setSinkNode] = useState('T');
  const [edges, setEdges] = useState(PRESETS[0].edges);
  const [stepIdx, setStepIdx] = useState(999);
  const [dragOverrides, setDragOverrides] = useState({});
  const dragRef = useRef({ id: null, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setSourceNode(p.source);
    setSinkNode(p.sink);
    setEdges(p.edges.map((e) => ({ ...e })));
    setStepIdx(999);
    setDragOverrides({});
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    setDragOverrides({});
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    const s = mode === 'MAX_FLOW' ? 'S' : 'A';
    const t = mode === 'MAX_FLOW' ? 'T' : 'E';
    setSourceNode(s);
    setSinkNode(t);
    setEdges([
      { from: s, to: 'B', capacity: rnd(4, 12) },
      { from: s, to: 'C', capacity: rnd(4, 12) },
      { from: 'B', to: 'C', capacity: rnd(2, 6) },
      { from: 'B', to: 'D', capacity: rnd(4, 11) },
      { from: 'C', to: 'D', capacity: rnd(3, 10) },
      { from: 'C', to: t, capacity: rnd(3, 9) },
      { from: 'D', to: t, capacity: rnd(5, 13) },
    ]);
    setStepIdx(999);
  };

  const lockout = useMemo(() => {
    if (mode === 'MAX_FLOW') {
      return checkMatchesCurrentDailyProblem('NF', {
        sourceNode,
        sinkNode,
        edges: edges.map((e) => ({ from: e.from, to: e.to, capacity: e.capacity })),
      });
    }
    return checkMatchesCurrentDailyProblem('SR', {
      startNode: sourceNode,
      targetNode: sinkNode,
      edges: edges.map((e) => ({ from: e.from, to: e.to, weight: e.capacity })),
    });
  }, [mode, sourceNode, sinkNode, edges]);

  const solved = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };
    if (mode === 'MAX_FLOW') {
      return solveNetworkFlow({ edges, sourceNode, sinkNode });
    }
    return solveShortestPath({
      edges: edges.map((e) => ({ from: e.from, to: e.to, weight: e.capacity })),
      startNode: sourceNode,
      targetNode: sinkNode,
    });
  }, [lockout, mode, edges, sourceNode, sinkNode]);

  const nodesList = useMemo(() => {
    const raw = solved?.nodes || solved?.allNodes || [];
    const s = solved?.source || sourceNode.toUpperCase();
    const t = solved?.sink || solved?.target || sinkNode.toUpperCase();
    return [...raw].sort((a, b) => {
      if (a === s) return -1;
      if (b === s) return 1;
      if (a === t) return 1;
      if (b === t) return -1;
      return a.localeCompare(b);
    });
  }, [solved, sourceNode, sinkNode]);

  const basePositions = useMemo(() => {
    if (nodesList.length === 0) return {};
    const s = nodesList[0];
    const t = nodesList[nodesList.length - 1];
    const mids = nodesList.slice(1, -1);
    const pos = {
      [s]: { x: 115, y: 265 },
      [t]: { x: 785, y: 265 },
    };
    const midPos = layoutCircularGraph(
      mids.map((id) => ({ id })),
      450,
      265,
      195,
      165
    );
    return { ...pos, ...midPos };
  }, [nodesList]);

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG' && Array.isArray(imported.config?.edges)) {
      if (imported.config.mode) setMode(imported.config.mode);
      if (imported.config.sourceNode) setSourceNode(imported.config.sourceNode);
      if (imported.config.sinkNode) setSinkNode(imported.config.sinkNode);
      setEdges(imported.config.edges);
      setDragOverrides({});
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.edgeFlows) || Array.isArray(p.edges)) {
      const srcEdges = p.edges || p.edgeFlows;
      setMode(p.maxFlow !== undefined ? 'MAX_FLOW' : 'SHORTEST_ROUTE');
      setSourceNode(p.source || p.startNode || 'S');
      setSinkNode(p.sink || p.target || p.targetNode || 'T');
      setEdges(
        srcEdges.map((e) => ({
          from: e.from,
          to: e.to,
          capacity: Number(e.capacity ?? e.cost ?? e.weight ?? 1),
        }))
      );
      setDragOverrides({});
    } else {
      setImportError('JSON file does not contain compatible Network Flow / Shortest Route edges.');
    }
  };

  const getPos = (id) => dragOverrides[id] || basePositions[id] || { x: 450, y: 265 };
  const startDrag = (id, ev) => {
    ev.stopPropagation();
    const p = getPos(id);
    dragRef.current = { id, startX: ev.clientX, startY: ev.clientY, origX: p.x, origY: p.y };
  };
  const moveDrag = (ev) => {
    if (!dragRef.current.id) return;
    setDragOverrides((prev) => ({
      ...prev,
      [dragRef.current.id]: {
        x: dragRef.current.origX + (ev.clientX - dragRef.current.startX),
        y: dragRef.current.origY + (ev.clientY - dragRef.current.startY),
      },
    }));
  };
  const stopDrag = () => {
    dragRef.current.id = null;
  };

  const maxStep =
    mode === 'MAX_FLOW'
      ? Math.max(0, (solved?.augmentingPaths?.length || 1) - 1)
      : Math.max(0, (solved?.steps?.length || 1) - 1);
  const clampedStep = Math.min(stepIdx, maxStep);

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

    const activeAug = mode === 'MAX_FLOW' ? solved.augmentingPaths?.[clampedStep] : null;
    const flowSnap = mode === 'MAX_FLOW' ? activeAug?.flowSnapshot || solved.edgeFlows || [] : [];
    const activeArcSet = new Set((activeAug?.arcs || []).map((a) => `${a.from}->${a.to}`));

    const shortestPathSet = new Set();
    if (mode === 'SHORTEST_ROUTE' && solved.isReachable && clampedStep === maxStep) {
      for (let i = 0; i < solved.path.length - 1; i++) {
        shortestPathSet.add(`${solved.path[i]}->${solved.path[i + 1]}`);
      }
    }

    const activeDijkStep = mode === 'SHORTEST_ROUTE' ? solved.steps?.[clampedStep] : null;
    const minCutSet = new Set(solved.minCutReachable || []);
    const isFinalMaxFlow = mode === 'MAX_FLOW' && clampedStep === maxStep && !solved.isDisconnected;

    // Pair check for bidirectional curvature
    const pairExists = new Set(edges.map((e) => `${String(e.from).toUpperCase()}->${String(e.to).toUpperCase()}`));

    return (
      <g onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerLeave={stopDrag}>
        <defs>
          <marker id="nf-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-edge-default)" />
          </marker>
          <marker id="nf-arrow-opt" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-optimal)" />
          </marker>
          <marker id="nf-arrow-crit" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-critical)" />
          </marker>
        </defs>

        {showGrid &&
          Array.from({ length: 15 }, (_, i) => (
            <line key={`g-${i}`} x1={i * 60} y1="0" x2={i * 60} y2="560" stroke="var(--viz-grid-minor)" strokeWidth="1" />
          ))}

        {/* Arcs */}
        {(mode === 'MAX_FLOW' ? flowSnap : edges).map((arc, idx) => {
          const u = String(arc.from).toUpperCase();
          const v = String(arc.to).toUpperCase();
          const p1 = getPos(u);
          const p2 = getPos(v);
          const hasReverse = pairExists.has(`${v}->${u}`);
          const pathObj = buildEdgePath(p1, p2, {
            curved: hasReverse,
            curveOffset: 30,
            startRadius: 24,
            endRadius: 27,
          });
          if (!pathObj) return null;

          const key = `${u}->${v}`;
          const isCut = isFinalMaxFlow && minCutSet.has(u) && !minCutSet.has(v);
          const isActive =
            mode === 'MAX_FLOW'
              ? activeArcSet.has(key) || (arc.flow > 0 && clampedStep === maxStep)
              : shortestPathSet.has(key) ||
                (activeDijkStep?.currentNode === u && activeDijkStep?.relaxedNode === v);

          const stroke = isCut
            ? 'var(--viz-critical)'
            : isActive
              ? 'var(--viz-optimal)'
              : 'var(--viz-edge-default)';
          const marker = isCut
            ? 'url(#nf-arrow-crit)'
            : isActive
              ? 'url(#nf-arrow-opt)'
              : 'url(#nf-arrow)';

          const label =
            mode === 'MAX_FLOW'
              ? `${formatVizNumber(arc.flow, formatConfig)} / ${formatVizNumber(arc.capacity, formatConfig)}`
              : formatVizNumber(arc.capacity, formatConfig);

          // Offset crossing diagonal arc labels slightly along the segment so labels stay legible
          const dxArc = p2.x - p1.x;
          const dyArc = p2.y - p1.y;
          const lenArc = Math.hypot(dxArc, dyArc) || 1;
          const isLongDiag = !hasReverse && lenArc > 220;
          const shiftT = isLongDiag ? (idx % 2 === 0 ? -0.14 : 0.14) : 0;
          const lblX = pathObj.labelX + dxArc * shiftT;
          const lblY = pathObj.labelY + dyArc * shiftT;

          return (
            <g key={`arc-${idx}`}>
              <path
                d={pathObj.d}
                fill="none"
                stroke={stroke}
                strokeWidth={isActive || isCut ? 3 : 1.8}
                strokeDasharray={isCut ? '7 4' : undefined}
                markerEnd={marker}
              />
              <rect
                x={lblX - 24}
                y={lblY - 10}
                width="48"
                height="20"
                rx="4"
                fill="var(--viz-tooltip-bg)"
                stroke={isCut ? 'var(--viz-critical)' : 'var(--border-subtle)'}
                strokeWidth="1"
              />
              <text
                x={lblX}
                y={lblY + 4}
                fill={isCut ? 'var(--viz-critical)' : isActive ? 'var(--viz-optimal)' : 'var(--text-main)'}
                fontSize="10.5"
                fontWeight="700"
                textAnchor="middle"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Nodes */}
        {nodesList.map((id) => {
          const pos = getPos(id);
          const isSrc = id === (solved.source || sourceNode.toUpperCase());
          const isSnk = id === (solved.sink || solved.target || sinkNode.toUpperCase());
          const inS = isFinalMaxFlow && minCutSet.has(id);
          const distVal = activeDijkStep?.distances?.[id];
          const inFinalPath = mode === 'SHORTEST_ROUTE' && clampedStep === maxStep && solved.path?.includes(id);

          return (
            <g
              key={id}
              data-no-pan="true"
              style={{ cursor: 'grab' }}
              onPointerDown={(ev) => startDrag(id, ev)}
              onMouseEnter={() =>
                setTooltip({
                  x: pos.x,
                  y: pos.y - 26,
                  title: `NODE ${id}`,
                  lines: [
                    isSrc ? 'Source / Origin' : isSnk ? 'Sink / Destination' : 'Intermediate Transshipment Node',
                    ...(mode === 'MAX_FLOW' && isFinalMaxFlow ? [`Min-Cut Partition: ${inS ? 'S (Reachable)' : 'T (Saturated)'}`] : []),
                    ...(mode === 'SHORTEST_ROUTE'
                      ? [`Distance d(${id}) = ${Number.isFinite(distVal) ? formatVizNumber(distVal, formatConfig) : '∞'}`]
                      : []),
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <circle
                cx={pos.x}
                cy={pos.y}
                r="24"
                fill="var(--viz-node-bg)"
                stroke={
                  inFinalPath || isSrc || isSnk
                    ? 'var(--viz-optimal)'
                    : isFinalMaxFlow && !inS
                      ? 'var(--viz-series-2)'
                      : 'var(--viz-node-border)'
                }
                strokeWidth={isSrc || isSnk || inFinalPath ? 3 : 2}
              />
              <text x={pos.x} y={pos.y + 4} fill="var(--text-main)" fontSize="14" fontWeight="800" textAnchor="middle">
                {id}
              </text>
              {mode === 'SHORTEST_ROUTE' && (
                <SvgMathText
                  text={`d=${Number.isFinite(distVal) ? formatVizNumber(distVal, formatConfig) : '∞'}`}
                  x={pos.x}
                  y={pos.y + 36}
                  fill="var(--viz-series-2)"
                  fontSize={10.5}
                  fontWeight={700}
                />
              )}
              {mode === 'MAX_FLOW' && isFinalMaxFlow && (
                <text x={pos.x} y={pos.y + 36} fill={inS ? 'var(--viz-series-1)' : 'var(--viz-series-2)'} fontSize="10" fontWeight="700" textAnchor="middle">
                  {inS ? 'SET S' : 'SET T'}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="NETWORK & FLOW CONTROLS"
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
            <div className="visual-control-label">NETWORK MODE</div>
            <div className="visual-action-row">
              <button
                type="button"
                onClick={() => { setMode('MAX_FLOW'); setStepIdx(999); }}
                className={`viz-toolbar-btn ${mode === 'MAX_FLOW' ? 'is-active' : ''}`}
              >
                MAX-FLOW / MIN-CUT
              </button>
              <button
                type="button"
                onClick={() => { setMode('SHORTEST_ROUTE'); setStepIdx(999); }}
                className={`viz-toolbar-btn ${mode === 'SHORTEST_ROUTE' ? 'is-active' : ''}`}
              >
                SHORTEST ROUTE
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '4px' }}>
              <label style={{ fontSize: '0.74rem' }}>
                SOURCE
                <input type="text" value={sourceNode} onChange={(e) => setSourceNode(e.target.value.toUpperCase())} className="pill-input" style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '0.74rem' }}>
                SINK / TARGET
                <input type="text" value={sinkNode} onChange={(e) => setSinkNode(e.target.value.toUpperCase())} className="pill-input" style={{ width: '100%' }} />
              </label>
            </div>
          </div>

          {maxStep > 0 && (
            <div className="visual-control-group">
              <div className="visual-control-label">
                <span>{mode === 'MAX_FLOW' ? 'AUGMENTING STEP' : 'DIJKSTRA STEP'}</span>
                <span>{clampedStep + 1} / {maxStep + 1}</span>
              </div>
              <input
                type="range"
                min={0}
                max={maxStep}
                value={clampedStep}
                onChange={(e) => setStepIdx(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--neon)' }}
              />
            </div>
          )}

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>ARCS ({edges.length})</span>
              {edges.length < 16 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => setEdges((prev) => [...prev, { from: sourceNode, to: sinkNode, capacity: 5 }])}
                >
                  + ADD
                </button>
              )}
            </div>
            {edges.map((e, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 24px', gap: '4px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={e.from}
                  onChange={(ev) => setEdges((prev) => prev.map((it, i) => (i === idx ? { ...it, from: ev.target.value.toUpperCase() } : it)))}
                  className="pill-input"
                  placeholder="From"
                />
                <input
                  type="text"
                  value={e.to}
                  onChange={(ev) => setEdges((prev) => prev.map((it, i) => (i === idx ? { ...it, to: ev.target.value.toUpperCase() } : it)))}
                  className="pill-input"
                  placeholder="To"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={e.capacity}
                  onChange={(ev) => setEdges((prev) => prev.map((it, i) => (i === idx ? { ...it, capacity: ev.target.value } : it)))}
                  className="pill-input"
                />
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={edges.length <= 1}
                  onClick={() => setEdges((prev) => prev.filter((_, i) => i !== idx))}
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
          title={mode === 'MAX_FLOW' ? 'NETWORK FLOW & MIN-CUT DIAGRAM' : 'SHORTEST ROUTE (DIJKSTRA) GRAPH'}
          moduleId="network-flow"
          exportPrefix={`pod_${mode.toLowerCase()}`}
          statusBadge={
            lockout?.isMatch
              ? 'LOCKED'
              : solved?.error
                ? 'INVALID'
                : mode === 'MAX_FLOW'
                  ? `MAX FLOW = ${formatVizNumber(solved.maxFlow, formatConfig)}`
                  : solved.isReachable
                    ? `MIN DIST = ${formatVizNumber(solved.totalDistance, formatConfig)}`
                    : 'UNREACHABLE'
          }
          statusVariant={
            lockout?.isMatch || solved?.error || (mode === 'SHORTEST_ROUTE' && !solved?.isReachable)
              ? 'error'
              : solved?.isDisconnected
                ? 'warning'
                : 'optimal'
          }
          tooltip={tooltip}
          extraToolbar={
            Object.keys(dragOverrides).length > 0 ? (
              <button type="button" className="viz-toolbar-btn" onClick={() => setDragOverrides({})}>
                RESET NODES
              </button>
            ) : null
          }
          metrics={
            !lockout?.isMatch && !solved?.error
              ? mode === 'MAX_FLOW'
                ? [
                    { label: 'Max Flow', value: formatVizNumber(solved.maxFlow, formatConfig), highlight: true },
                    { label: 'Min-Cut Cap', value: formatVizNumber(solved.cutCapacity, formatConfig) },
                    { label: 'Augmentations', value: solved.augmentingPaths?.length || 0 },
                  ]
                : [
                    {
                      label: 'Shortest Distance',
                      value: solved.isReachable ? formatVizNumber(solved.totalDistance, formatConfig) : '∞',
                      highlight: true,
                    },
                    { label: 'Path', value: solved.isReachable ? solved.path.join(' → ') : 'Unreachable' },
                  ]
              : []
          }
          configData={{ mode, sourceNode, sinkNode, edges }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={
            mode === 'MAX_FLOW'
              ? [
                  { label: 'Active / Flowing Arc', color: 'var(--viz-optimal)' },
                  { label: 'Min-Cut Saturated Arc (S → T)', color: 'var(--viz-critical)', dashed: true },
                ]
              : [{ label: 'Shortest Path', color: 'var(--viz-optimal)' }]
          }
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default NetworkFlowVisual;
