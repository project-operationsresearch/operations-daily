import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { layoutLayeredDAG } from '../../../services/visual/graphLayoutEngine';

const PRESETS = [
  {
    id: 'machine_stop',
    label: '5 Whys: CNC Machine Tripped Breaker',
    nodes: [
      { id: 'P1', parentId: null, text: 'CNC machine stopped mid-cycle', countermeasure: '' },
      { id: 'W1', parentId: 'P1', text: 'Why 1: Overload fuse tripped', countermeasure: '' },
      { id: 'W2', parentId: 'W1', text: 'Why 2: Bearing lacked lubrication', countermeasure: '' },
      { id: 'W3', parentId: 'W2', text: 'Why 3: Oil pump clogged with debris', countermeasure: '' },
      { id: 'W4', parentId: 'W3', text: 'Why 4: Strainer mesh missing on intake', countermeasure: 'Install 100-micron intake strainer + PM check' },
      { id: 'W1B', parentId: 'P1', text: 'Why 1B: Coolant motor stalled', countermeasure: '' },
      { id: 'W2B', parentId: 'W1B', text: 'Why 2B: Thermal relay aged out', countermeasure: 'Replace relay on 12-month PM schedule' },
    ],
  },
  {
    id: 'late_shipment',
    label: '5 Whys: Customer Shipment Missed SLA',
    nodes: [
      { id: 'P1', parentId: null, text: 'Order shipped 1 day late', countermeasure: '' },
      { id: 'W1', parentId: 'P1', text: 'Why 1: Missed 4 PM carrier cutoff', countermeasure: '' },
      { id: 'W2', parentId: 'W1', text: 'Why 2: Pick list released at 2:30 PM', countermeasure: '' },
      { id: 'W3', parentId: 'W2', text: 'Why 3: Manual ERP batch sync ran once daily', countermeasure: 'Enable hourly event-driven WMS order sync' },
    ],
  },
];

const WhyWhyVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [nodes, setNodes] = useState(PRESETS[0].nodes);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setNodes(p.nodes.map((n) => ({ ...n })));
    setImportError('');
  };

  const handleRandomize = () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    applyPreset(pick.id);
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && Array.isArray(cfg.nodes)) {
      setNodes(cfg.nodes);
    } else {
      setImportError('JSON file does not contain valid Why-Why tree nodes.');
    }
  };

  const parentSet = useMemo(() => new Set(nodes.map((n) => n.parentId).filter(Boolean)), [nodes]);
  const edges = useMemo(
    () => nodes.filter((n) => n.parentId).map((n) => ({ from: n.parentId, to: n.id })),
    [nodes]
  );

  const layout = useMemo(
    () =>
      layoutLayeredDAG(nodes, edges, {
        startX: 120,
        startY: 75,
        layerGap: 210,
        nodeGap: 126,
        minHeight: 520,
      }),
    [nodes, edges]
  );

  const addChildWhy = (parentId) => {
    setNodes((prev) => {
      let counter = prev.length + 1;
      let id = `W${counter}`;
      while (prev.some((n) => n.id === id)) {
        counter += 1;
        id = `W${counter}`;
      }
      return [
        ...prev,
        { id, parentId, text: 'Why: New cause...', countermeasure: '' },
      ];
    });
  };

  const deleteSubtree = (targetId) => {
    const toRemove = new Set([targetId]);
    let changed = true;
    while (changed) {
      changed = false;
      nodes.forEach((n) => {
        if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
          toRemove.add(n.id);
          changed = true;
        }
      });
    }
    setNodes((prev) => prev.filter((n) => !toRemove.has(n.id)));
  };

  const BOX_W = 166;
  const BOX_H = 66;

  const renderSvg = ({ showGrid }) => (
    <g>
      <defs>
        <marker id="ww-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-edge-default)" />
        </marker>
      </defs>

      {showGrid &&
        Array.from({ length: 16 }, (_, i) => (
          <line key={`g-${i}`} x1={i * 75} y1="0" x2={i * 75} y2={layout.height} stroke="var(--viz-grid-minor)" strokeWidth="1" />
        ))}

      {edges.map((e, i) => {
        const p1 = layout.positions[e.from];
        const p2 = layout.positions[e.to];
        if (!p1 || !p2) return null;
        const x1 = p1.x + BOX_W / 2;
        const x2 = p2.x - BOX_W / 2;
        const mid = (x1 + x2) / 2;
        return (
          <path
            key={`we-${i}`}
            d={`M ${x1} ${p1.y} C ${mid} ${p1.y}, ${mid} ${p2.y}, ${x2} ${p2.y}`}
            fill="none"
            stroke="var(--viz-edge-default)"
            strokeWidth="2"
            markerEnd="url(#ww-arrow)"
          />
        );
      })}

      {nodes.map((node) => {
        const pos = layout.positions[node.id] || { x: 120, y: 200 };
        const isProblem = !node.parentId;
        const isRootLeaf = !isProblem && !parentSet.has(node.id);
        const borderCol = isProblem
          ? 'var(--viz-critical)'
          : isRootLeaf
            ? 'var(--viz-optimal)'
            : 'var(--viz-node-border)';

        const words = String(node.text || '').split(/\s+/);
        const lines = [''];
        words.forEach((w) => {
          if ((lines[lines.length - 1] + ' ' + w).trim().length <= 22) {
            lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
          } else {
            lines.push(w);
          }
        });

        return (
          <g key={node.id}>
            <rect
              x={pos.x - BOX_W / 2}
              y={pos.y - BOX_H / 2}
              width={BOX_W}
              height={BOX_H}
              rx="7"
              fill={isProblem ? 'var(--error-bg)' : 'var(--viz-node-bg)'}
              stroke={borderCol}
              strokeWidth={isProblem || isRootLeaf ? 2.5 : 1.8}
            />
            <text
              x={pos.x - BOX_W / 2 + 8}
              y={pos.y - BOX_H / 2 + 13}
              fill={borderCol}
              fontSize="8.8"
              fontWeight="800"
            >
              {isProblem ? 'PROBLEM' : isRootLeaf ? 'ROOT CAUSE ★' : 'WHY'}
            </text>
            {lines.slice(0, 3).map((ln, li) => (
              <text
                key={li}
                x={pos.x}
                y={pos.y - 4 + li * 13}
                fill="var(--text-main)"
                fontSize="10.2"
                fontWeight="700"
                textAnchor="middle"
              >
                {ln}
              </text>
            ))}

            {isRootLeaf && node.countermeasure && (() => {
              const cmWords = `FIX: ${String(node.countermeasure || '').trim()}`.split(/\s+/);
              const cmLines = [''];
              cmWords.forEach((w) => {
                if ((cmLines[cmLines.length - 1] + ' ' + w).trim().length <= 26) {
                  cmLines[cmLines.length - 1] = (cmLines[cmLines.length - 1] + ' ' + w).trim();
                } else {
                  cmLines.push(w);
                }
              });
              const shown = cmLines.slice(0, 2);
              if (cmLines.length > 2) {
                shown[1] = `${shown[1].slice(0, 23).trimEnd()}…`;
              }
              const pillH = shown.length > 1 ? 30 : 22;
              return (
                <g>
                  <rect
                    x={pos.x - (BOX_W + 12) / 2}
                    y={pos.y + BOX_H / 2 + 5}
                    width={BOX_W + 12}
                    height={pillH}
                    rx="4"
                    fill="var(--success-bg)"
                    stroke="var(--viz-series-1)"
                    strokeWidth="1"
                  />
                  {shown.map((line, li) => (
                    <text
                      key={li}
                      x={pos.x}
                      y={pos.y + BOX_H / 2 + 18 + li * 11}
                      fill="var(--viz-series-1)"
                      fontSize="8.8"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })()}
          </g>
        );
      })}
    </g>
  );

  return (
    <VisualEditorLayout
      controlsTitle="WHY–WHY TREE BUILDER"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError}
      controlsContent={
        <>
          {nodes.map((node) => {
            const isProblem = !node.parentId;
            const isLeaf = !isProblem && !parentSet.has(node.id);
            return (
              <div key={node.id} className="visual-control-group">
                <div className="visual-control-label">
                  <span>{isProblem ? 'PROBLEM STATEMENT' : isLeaf ? 'ROOT CAUSE' : `NODE (${node.id})`}</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {nodes.length < 14 && (
                      <button type="button" className="viz-toolbar-btn" onClick={() => addChildWhy(node.id)}>
                        + WHY
                      </button>
                    )}
                    {!isProblem && (
                      <button type="button" className="viz-toolbar-btn" onClick={() => deleteSubtree(node.id)}>
                        ×
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={node.text}
                  onChange={(e) =>
                    setNodes((prev) => prev.map((n) => (n.id === node.id ? { ...n, text: e.target.value } : n)))
                  }
                  className="pill-input"
                  style={{ width: '100%', fontSize: '0.76rem' }}
                />
                {isLeaf && (
                  <input
                    type="text"
                    value={node.countermeasure || ''}
                    placeholder="Countermeasure / Action..."
                    onChange={(e) =>
                      setNodes((prev) =>
                        prev.map((n) => (n.id === node.id ? { ...n, countermeasure: e.target.value } : n))
                      )
                    }
                    className="pill-input"
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                )}
              </div>
            );
          })}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="WHY–WHY (5 WHYS) ROOT-CAUSE TREE"
          moduleId="why-why"
          exportPrefix="pod_why_why"
          viewBoxWidth={layout.width}
          viewBoxHeight={layout.height}
          statusBadge={`${nodes.length} NODES`}
          statusVariant="optimal"
          configData={{ nodes }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Problem Statement', color: 'var(--viz-critical)' },
            { label: 'Intermediate Why', color: 'var(--viz-node-border)' },
            { label: 'Root Cause Leaf', color: 'var(--viz-optimal)' },
            { label: 'Countermeasure', color: 'var(--viz-series-1)' },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default WhyWhyVisual;
