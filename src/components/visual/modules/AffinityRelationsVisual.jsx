import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const SERIES_COLORS = [
  'var(--viz-series-1)',
  'var(--viz-series-2)',
  'var(--viz-series-3)',
  'var(--viz-series-5)',
  'var(--viz-series-6)',
  'var(--viz-series-4)',
];

const PRESETS = [
  {
    id: 'affinity_quality_culture',
    label: 'Affinity: Manufacturing Quality Culture',
    mode: 'AFFINITY',
    problem: 'Quality Culture Improvement Themes',
    clusters: [
      {
        id: 'c1',
        title: 'Standard Work',
        cards: [
          { id: 'k1', text: 'Visual SOPs at every cell' },
          { id: 'k2', text: 'Layered process audits daily' },
          { id: 'k3', text: 'Clear defect escalation rule' },
        ],
      },
      {
        id: 'c2',
        title: 'Training & Skills',
        cards: [
          { id: 'k4', text: 'Cross-training skill matrix' },
          { id: 'k5', text: 'Onboarding mentor checklists' },
          { id: 'k6', text: 'SPC basics for operators' },
        ],
      },
      {
        id: 'c3',
        title: 'Equipment Reliability',
        cards: [
          { id: 'k7', text: 'Shift-start TPM inspections' },
          { id: 'k8', text: 'Quick-changeover fixture guides' },
          { id: 'k9', text: 'Automated torque checks' },
        ],
      },
      {
        id: 'c4',
        title: 'Communication',
        cards: [
          { id: 'k10', text: '10-min tiered shift huddles' },
          { id: 'k11', text: 'Digital Andon alert boards' },
          { id: 'k12', text: 'Closed-loop Kaizen feedback' },
        ],
      },
    ],
    relNodes: [
      { id: 'n1', label: 'PM Schedule Gaps' },
      { id: 'n2', label: 'Forecast Volatility' },
      { id: 'n3', label: 'Machine Breakdowns' },
      { id: 'n4', label: 'Material Shortages' },
      { id: 'n5', label: 'Overtime Spike' },
      { id: 'n6', label: 'Late Shipments' },
    ],
    relEdges: [
      { id: 'e1', from: 'n1', to: 'n3' },
      { id: 'e2', from: 'n2', to: 'n4' },
      { id: 'e3', from: 'n2', to: 'n5' },
      { id: 'e4', from: 'n3', to: 'n5' },
      { id: 'e5', from: 'n3', to: 'n6' },
      { id: 'e6', from: 'n4', to: 'n6' },
      { id: 'e7', from: 'n5', to: 'n6' },
      { id: 'e8', from: 'n1', to: 'n5' },
      { id: 'e9', from: 'n4', to: 'n5' },
    ],
  },
  {
    id: 'relations_prod_delays',
    label: 'Relations: Root Drivers of Production Delays',
    mode: 'RELATIONS',
    problem: 'Root Drivers of Production Delays',
    clusters: [
      {
        id: 'c1',
        title: 'Planning & Flow',
        cards: [
          { id: 'k1', text: 'Frequent schedule reslots' },
          { id: 'k2', text: 'Unbalanced workstation loads' },
          { id: 'k3', text: 'Missing WIP buffer caps' },
        ],
      },
      {
        id: 'c2',
        title: 'Equipment & Tooling',
        cards: [
          { id: 'k4', text: 'Delayed spare parts delivery' },
          { id: 'k5', text: 'Unplanned die maintenance' },
        ],
      },
      {
        id: 'c3',
        title: 'Material Supply',
        cards: [
          { id: 'k6', text: 'Supplier lead-time drift' },
          { id: 'k7', text: 'Late incoming inspection' },
        ],
      },
    ],
    relNodes: [
      { id: 'n1', label: 'PM Schedule Gaps' },
      { id: 'n2', label: 'Forecast Volatility' },
      { id: 'n3', label: 'Machine Breakdowns' },
      { id: 'n4', label: 'Material Shortages' },
      { id: 'n5', label: 'Overtime Spike' },
      { id: 'n6', label: 'Late Shipments' },
    ],
    relEdges: [
      { id: 'e1', from: 'n1', to: 'n3' },
      { id: 'e2', from: 'n2', to: 'n4' },
      { id: 'e3', from: 'n2', to: 'n5' },
      { id: 'e4', from: 'n3', to: 'n5' },
      { id: 'e5', from: 'n3', to: 'n6' },
      { id: 'e6', from: 'n4', to: 'n6' },
      { id: 'e7', from: 'n5', to: 'n6' },
      { id: 'e8', from: 'n1', to: 'n5' },
      { id: 'e9', from: 'n4', to: 'n5' },
    ],
  },
  {
    id: 'relations_supplier_defects',
    label: 'Relations: Supplier Defect Escalation',
    mode: 'RELATIONS',
    problem: 'Supplier Defect Escalation Digraph',
    clusters: [
      {
        id: 'c1',
        title: 'Specs & Contracts',
        cards: [
          { id: 'k1', text: 'Ambiguous tolerance callouts' },
          { id: 'k2', text: 'Outdated drawing revisions' },
        ],
      },
      {
        id: 'c2',
        title: 'Incoming QA',
        cards: [
          { id: 'k3', text: 'Skip-lot sampling gaps' },
          { id: 'k4', text: 'Slow SCAR turnaround' },
        ],
      },
    ],
    relNodes: [
      { id: 'n1', label: 'Unclear Spec Sheet' },
      { id: 'n2', label: 'Weak Incoming QA' },
      { id: 'n3', label: 'Vendor Process Drift' },
      { id: 'n4', label: 'Line Scrap & Rework' },
      { id: 'n5', label: 'Warranty Returns' },
      { id: 'n6', label: 'Customer Churn' },
    ],
    relEdges: [
      { id: 'e1', from: 'n1', to: 'n3' },
      { id: 'e2', from: 'n1', to: 'n2' },
      { id: 'e3', from: 'n2', to: 'n4' },
      { id: 'e4', from: 'n3', to: 'n4' },
      { id: 'e5', from: 'n3', to: 'n5' },
      { id: 'e6', from: 'n4', to: 'n5' },
      { id: 'e7', from: 'n5', to: 'n6' },
      { id: 'e8', from: 'n2', to: 'n5' },
    ],
  },
];

function cloneClusters(clusters) {
  return (clusters || []).map((c, ci) => ({
    id: String(c.id || `c_${ci + 1}`),
    title: String(c.title || `Theme ${ci + 1}`),
    cards: Array.isArray(c.cards)
      ? c.cards.map((k, ki) => ({
          id: String(k.id || `k_${ci}_${ki}`),
          text: String(k.text || 'Idea'),
        }))
      : [],
  }));
}

function cloneRelNodes(nodes) {
  return (nodes || []).map((n, i) => ({
    id: String(n.id || `n_${i + 1}`),
    label: String(n.label || `Factor ${i + 1}`),
  }));
}

function cloneRelEdges(edges) {
  return (edges || []).map((e, i) => ({
    id: String(e.id || `e_${i + 1}`),
    from: String(e.from),
    to: String(e.to),
  }));
}

function wrapTextLines(text, maxChars = 22, maxLines = 4) {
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

function clipRectPoint(cx, cy, halfW, halfH, tx, ty) {
  const dx = tx - cx;
  const dy = ty - cy;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return { x: cx, y: cy };
  const scaleX = Math.abs(dx) > 1e-6 ? halfW / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 1e-6 ? halfH / Math.abs(dy) : Infinity;
  const t = Math.min(scaleX, scaleY);
  return { x: cx + dx * t, y: cy + dy * t };
}

const AffinityRelationsVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState(PRESETS[0].mode);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [clusters, setClusters] = useState(() => cloneClusters(PRESETS[0].clusters));
  const [relNodes, setRelNodes] = useState(() => cloneRelNodes(PRESETS[0].relNodes));
  const [relEdges, setRelEdges] = useState(() => cloneRelEdges(PRESETS[0].relEdges));
  const [newEdgeFrom, setNewEdgeFrom] = useState(PRESETS[0].relNodes[0].id);
  const [newEdgeTo, setNewEdgeTo] = useState(PRESETS[0].relNodes[1].id);
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setProblem(p.problem);
    setClusters(cloneClusters(p.clusters));
    const n = cloneRelNodes(p.relNodes);
    setRelNodes(n);
    setRelEdges(cloneRelEdges(p.relEdges));
    if (n.length >= 2) {
      setNewEdgeFrom(n[0].id);
      setNewEdgeTo(n[1].id);
    }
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
    if (!cfg || (cfg.mode !== 'AFFINITY' && cfg.mode !== 'RELATIONS' && !Array.isArray(cfg.clusters) && !Array.isArray(cfg.relNodes))) {
      setImportError('JSON file does not contain valid Affinity & Relations data.');
      return;
    }
    if (cfg.mode === 'AFFINITY' || cfg.mode === 'RELATIONS') setMode(cfg.mode);
    if (typeof cfg.problem === 'string' && cfg.problem.trim()) setProblem(cfg.problem);
    if (Array.isArray(cfg.clusters) && cfg.clusters.length >= 1) setClusters(cloneClusters(cfg.clusters));
    if (Array.isArray(cfg.relNodes) && cfg.relNodes.length >= 2) {
      const n = cloneRelNodes(cfg.relNodes);
      setRelNodes(n);
      setNewEdgeFrom(n[0].id);
      setNewEdgeTo(n[1].id);
    }
    if (Array.isArray(cfg.relEdges)) setRelEdges(cloneRelEdges(cfg.relEdges));
  };

  // Affinity actions
  const addCluster = () => {
    if (clusters.length >= 6) return;
    const id = `c_${Date.now()}`;
    setClusters((prev) => [
      ...prev,
      { id, title: `Theme ${prev.length + 1}`, cards: [{ id: `k_${Date.now()}`, text: 'New observation' }] },
    ]);
  };

  const removeCluster = (clusterId) => {
    if (clusters.length <= 2) return;
    setClusters((prev) => prev.filter((c) => c.id !== clusterId));
  };

  const renameCluster = (clusterId, title) => {
    setClusters((prev) => prev.map((c) => (c.id === clusterId ? { ...c, title } : c)));
  };

  const addCard = (clusterId) => {
    setClusters((prev) =>
      prev.map((c) =>
        c.id === clusterId
          ? { ...c, cards: [...c.cards, { id: `k_${Date.now()}_${Math.floor(Math.random() * 1000)}`, text: 'New idea card' }] }
          : c
      )
    );
  };

  const updateCardText = (clusterId, cardId, text) => {
    setClusters((prev) =>
      prev.map((c) =>
        c.id === clusterId
          ? { ...c, cards: c.cards.map((k) => (k.id === cardId ? { ...k, text } : k)) }
          : c
      )
    );
  };

  const removeCard = (clusterId, cardId) => {
    setClusters((prev) =>
      prev.map((c) => (c.id === clusterId ? { ...c, cards: c.cards.filter((k) => k.id !== cardId) } : c))
    );
  };

  const moveCardToCluster = (fromClusterId, cardId, toClusterId) => {
    if (fromClusterId === toClusterId) return;
    setClusters((prev) => {
      let moved = null;
      const stripped = prev.map((c) => {
        if (c.id !== fromClusterId) return c;
        const found = c.cards.find((k) => k.id === cardId);
        if (found) moved = found;
        return { ...c, cards: c.cards.filter((k) => k.id !== cardId) };
      });
      if (!moved) return prev;
      return stripped.map((c) => (c.id === toClusterId ? { ...c, cards: [...c.cards, moved] } : c));
    });
  };

  // Relations actions
  const addRelNode = () => {
    if (relNodes.length >= 10) return;
    const id = `n_${Date.now()}`;
    setRelNodes((prev) => [...prev, { id, label: `Factor ${prev.length + 1}` }]);
  };

  const updateRelNode = (id, label) => {
    setRelNodes((prev) => prev.map((n) => (n.id === id ? { ...n, label } : n)));
  };

  const removeRelNode = (id) => {
    if (relNodes.length <= 3) return;
    const remaining = relNodes.filter((n) => n.id !== id);
    setRelNodes(remaining);
    setRelEdges((prev) => prev.filter((e) => e.from !== id && e.to !== id));
    if (newEdgeFrom === id && remaining.length > 0) setNewEdgeFrom(remaining[0].id);
    if (newEdgeTo === id && remaining.length > 1) setNewEdgeTo(remaining[1].id);
  };

  const addRelEdge = () => {
    if (!newEdgeFrom || !newEdgeTo || newEdgeFrom === newEdgeTo) return;
    const exists = relEdges.some((e) => e.from === newEdgeFrom && e.to === newEdgeTo);
    if (exists) return;
    setRelEdges((prev) => [...prev, { id: `e_${Date.now()}`, from: newEdgeFrom, to: newEdgeTo }]);
  };

  const removeRelEdge = (edgeId) => {
    setRelEdges((prev) => prev.filter((e) => e.id !== edgeId));
  };

  // Derived metrics & layout for RELATIONS
  const relationsAnalysis = useMemo(() => {
    const nodeMap = {};
    for (let i = 0; i < relNodes.length; i++) {
      nodeMap[relNodes[i].id] = relNodes[i];
    }
    const validEdges = relEdges.filter((e) => e.from !== e.to && nodeMap[e.from] && nodeMap[e.to]);
    const inDeg = {};
    const outDeg = {};
    const outList = {};
    const inList = {};
    for (let i = 0; i < relNodes.length; i++) {
      const id = relNodes[i].id;
      inDeg[id] = 0;
      outDeg[id] = 0;
      outList[id] = [];
      inList[id] = [];
    }
    for (let i = 0; i < validEdges.length; i++) {
      const e = validEdges[i];
      outDeg[e.from] += 1;
      inDeg[e.to] += 1;
      outList[e.from].push(nodeMap[e.to].label);
      inList[e.to].push(nodeMap[e.from].label);
    }

    let maxNet = -Infinity;
    let minNet = Infinity;
    for (let i = 0; i < relNodes.length; i++) {
      const id = relNodes[i].id;
      const net = outDeg[id] - inDeg[id];
      if (net > maxNet) maxNet = net;
      if (net < minNet) minNet = net;
    }

    const enriched = [];
    let driverCount = 0;
    let outcomeCount = 0;
    const W = 920;
    const H = 580;
    const cx = W / 2;
    const cy = H / 2 + 12;
    const rx = relNodes.length <= 4 ? 260 : 325;
    const ry = relNodes.length <= 4 ? 165 : 195;
    const boxW = 164;
    const boxH = 66;

    for (let i = 0; i < relNodes.length; i++) {
      const n = relNodes[i];
      const o = outDeg[n.id];
      const d = inDeg[n.id];
      const net = o - d;
      let role = 'INTERMEDIATE';
      if ((o > d && o >= 2) || (maxNet > 0 && net === maxNet)) {
        role = 'DRIVER';
        driverCount += 1;
      } else if ((d > o && d >= 2) || (minNet < 0 && net === minNet)) {
        role = 'OUTCOME';
        outcomeCount += 1;
      }
      const angle = (2 * Math.PI * i) / Math.max(1, relNodes.length) - Math.PI / 2;
      enriched.push({
        ...n,
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
        boxW,
        boxH,
        inDeg: d,
        outDeg: o,
        net,
        role,
        outLabels: outList[n.id],
        inLabels: inList[n.id],
      });
    }

    const posMap = {};
    for (let i = 0; i < enriched.length; i++) {
      posMap[enriched[i].id] = enriched[i];
    }

    return { nodes: enriched, posMap, edges: validEdges, driverCount, outcomeCount, W, H };
  }, [relNodes, relEdges]);

  // Derived layout for AFFINITY
  const affinityLayout = useMemo(() => {
    const colW = 205;
    const gap = 18;
    const padX = 28;
    const topY = 66;
    const headerH = 44;
    const cardGap = 10;
    const cardPadY = 12;
    const W = Math.max(900, clusters.length * colW + Math.max(0, clusters.length - 1) * gap + padX * 2);

    const startX = (W - (clusters.length * colW + Math.max(0, clusters.length - 1) * gap)) / 2;
    let maxBottom = 420;
    let totalCards = 0;

    const cols = [];
    for (let ci = 0; ci < clusters.length; ci++) {
      const c = clusters[ci];
      const x = startX + ci * (colW + gap);
      let curY = topY + headerH + 14;
      const renderedCards = [];
      for (let ki = 0; ki < c.cards.length; ki++) {
        const card = c.cards[ki];
        const lines = wrapTextLines(card.text, 23, 4);
        const h = Math.max(46, lines.length * 15 + cardPadY * 2);
        renderedCards.push({
          ...card,
          lines,
          x: x + 10,
          y: curY,
          w: colW - 20,
          h,
        });
        curY += h + cardGap;
        totalCards += 1;
      }
      const colBottom = Math.max(topY + 140, curY + 10);
      if (colBottom > maxBottom) maxBottom = colBottom;
      cols.push({
        ...c,
        color: SERIES_COLORS[ci % SERIES_COLORS.length],
        x,
        y: topY,
        w: colW,
        headerH,
        cards: renderedCards,
        innerBottom: colBottom,
      });
    }

    const H = Math.max(480, maxBottom + 36);
    for (let i = 0; i < cols.length; i++) {
      cols[i].h = H - topY - 26 - topY + topY;
      cols[i].boxH = Math.max(cols[i].innerBottom - topY, H - topY - 24);
    }

    return { W, H, cols, totalCards };
  }, [clusters]);

  const showNodeTooltip = (e, title, lines) => {
    setTooltip({ x: e.clientX, y: e.clientY, title, lines });
  };

  const renderAffinitySvg = (showGrid) => (
    <g>
      {showGrid && (
        <g opacity="0.22">
          {Array.from({ length: Math.ceil(affinityLayout.W / 40) }).map((_, i) => (
            <line key={`gx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={affinityLayout.H} stroke="var(--viz-grid-major)" strokeWidth="1" />
          ))}
          {Array.from({ length: Math.ceil(affinityLayout.H / 40) }).map((_, i) => (
            <line key={`gy-${i}`} x1="0" y1={i * 40} x2={affinityLayout.W} y2={i * 40} stroke="var(--viz-grid-major)" strokeWidth="1" />
          ))}
        </g>
      )}

      {/* Title */}
      <text
        x={affinityLayout.W / 2}
        y="34"
        fill="var(--text-main)"
        fontFamily="Orbitron, monospace"
        fontSize="16"
        fontWeight="800"
        textAnchor="middle"
        letterSpacing="1.2"
      >
        {problem.toUpperCase()}
      </text>
      <text
        x={affinityLayout.W / 2}
        y="52"
        fill="var(--text-muted)"
        fontSize="10.5"
        fontWeight="700"
        textAnchor="middle"
      >
        AFFINITY DIAGRAM · {clusters.length} THEMES · {affinityLayout.totalCards} IDEA CARDS
      </text>

      {affinityLayout.cols.map((col) => {
        const headerLines = wrapTextLines(col.title, 18, 2);
        return (
          <g key={col.id}>
            {/* Column container */}
            <rect
              x={col.x}
              y={col.y}
              width={col.w}
              height={col.boxH}
              rx="10"
              fill="var(--viz-surface)"
              stroke={col.color}
              strokeWidth="1.8"
              strokeOpacity="0.65"
            />
            {/* Column header */}
            <rect
              x={col.x}
              y={col.y}
              width={col.w}
              height={col.headerH}
              rx="9"
              fill="var(--viz-node-bg)"
              stroke={col.color}
              strokeWidth="1.8"
            />
            {/* Header bottom flat seam */}
            <rect
              x={col.x + 1}
              y={col.y + col.headerH - 8}
              width={col.w - 2}
              height="8"
              fill="var(--viz-node-bg)"
            />
            <line
              x1={col.x}
              y1={col.y + col.headerH}
              x2={col.x + col.w}
              y2={col.y + col.headerH}
              stroke={col.color}
              strokeWidth="1.6"
            />
            {headerLines.map((ln, li) => (
              <text
                key={li}
                x={col.x + 12}
                y={col.y + (headerLines.length === 1 ? 27 : 19 + li * 14)}
                fill={col.color}
                fontSize="11.5"
                fontWeight="800"
              >
                {ln}
              </text>
            ))}
            {/* Count pill */}
            <rect
              x={col.x + col.w - 34}
              y={col.y + 11}
              width="24"
              height="20"
              rx="6"
              fill="var(--viz-bg)"
              stroke={col.color}
              strokeWidth="1.2"
            />
            <text
              x={col.x + col.w - 22}
              y={col.y + 25}
              fill={col.color}
              fontSize="10.5"
              fontWeight="800"
              textAnchor="middle"
            >
              {col.cards.length}
            </text>

            {col.cards.length === 0 && (
              <text
                x={col.x + col.w / 2}
                y={col.y + col.headerH + 46}
                fill="var(--text-muted)"
                fontSize="10.5"
                textAnchor="middle"
                fontStyle="italic"
              >
                (No cards)
              </text>
            )}

            {col.cards.map((card) => (
              <g
                key={card.id}
                style={{ cursor: 'pointer' }}
                onMouseMove={(e) =>
                  showNodeTooltip(e, col.title, [card.text, `Theme cards: ${col.cards.length}`])
                }
                onMouseLeave={() => setTooltip(null)}
              >
                <rect
                  x={card.x}
                  y={card.y}
                  width={card.w}
                  height={card.h}
                  rx="7"
                  fill="var(--viz-node-bg)"
                  stroke="var(--border-subtle)"
                  strokeWidth="1.4"
                />
                <rect
                  x={card.x}
                  y={card.y}
                  width="4"
                  height={card.h}
                  rx="2"
                  fill={col.color}
                />
                {card.lines.map((ln, li) => (
                  <text
                    key={li}
                    x={card.x + 12}
                    y={card.y + 20 + li * 15}
                    fill="var(--text-main)"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {ln}
                  </text>
                ))}
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );

  const renderRelationsSvg = (showGrid) => {
    const { nodes, posMap, edges, W, H } = relationsAnalysis;
    const edgeSet = new Set(edges.map((e) => `${e.from}->${e.to}`));

    return (
      <g>
        <defs>
          <marker id="rel-arrow-default" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="var(--viz-edge-default)" />
          </marker>
          <marker id="rel-arrow-driver" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="var(--viz-optimal)" />
          </marker>
          <marker id="rel-arrow-outcome" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="var(--viz-critical)" />
          </marker>
        </defs>

        {showGrid && (
          <g opacity="0.22">
            {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
              <line key={`rgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
            {Array.from({ length: Math.ceil(H / 40) }).map((_, i) => (
              <line key={`rgy-${i}`} x1="0" y1={i * 40} x2={W} y2={i * 40} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}

        {/* Title */}
        <text
          x={W / 2}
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
        <text x={W / 2} y="50" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          INTERRELATIONSHIP DIGRAPH · CAUSE → EFFECT ({nodes.length} FACTORS, {edges.length} ARROWS)
        </text>

        {/* Directed Edges */}
        {edges.map((e) => {
          const src = posMap[e.from];
          const dst = posMap[e.to];
          if (!src || !dst) return null;
          const isBidi = edgeSet.has(`${e.to}->${e.from}`);
          const p1 = clipRectPoint(src.x, src.y, src.boxW / 2 + 4, src.boxH / 2 + 4, dst.x, dst.y);
          const p2 = clipRectPoint(dst.x, dst.y, dst.boxW / 2 + 6, dst.boxH / 2 + 6, src.x, src.y);

          const stroke =
            src.role === 'DRIVER'
              ? 'var(--viz-optimal)'
              : dst.role === 'OUTCOME'
                ? 'var(--viz-critical)'
                : 'var(--viz-edge-default)';
          const marker =
            src.role === 'DRIVER'
              ? 'url(#rel-arrow-driver)'
              : dst.role === 'OUTCOME'
                ? 'url(#rel-arrow-outcome)'
                : 'url(#rel-arrow-default)';

          let dStr;
          if (isBidi) {
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy) || 1;
            const off = 22;
            const cpx = mx - (dy / len) * off;
            const cpy = my + (dx / len) * off;
            dStr = `M ${p1.x} ${p1.y} Q ${cpx} ${cpy} ${p2.x} ${p2.y}`;
          } else {
            dStr = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
          }

          return (
            <path
              key={e.id}
              d={dStr}
              fill="none"
              stroke={stroke}
              strokeWidth="2.1"
              strokeOpacity="0.88"
              markerEnd={marker}
              style={{ cursor: 'pointer' }}
              onMouseMove={(ev) =>
                showNodeTooltip(ev, 'CAUSE → EFFECT', [`From: ${src.label}`, `To: ${dst.label}`])
              }
              onMouseLeave={() => setTooltip(null)}
            />
          );
        })}

        {/* Factor Nodes */}
        {nodes.map((n) => {
          const stroke =
            n.role === 'DRIVER'
              ? 'var(--viz-optimal)'
              : n.role === 'OUTCOME'
                ? 'var(--viz-critical)'
                : 'var(--viz-series-2)';
          const roleTag = n.role === 'DRIVER' ? 'KEY DRIVER' : n.role === 'OUTCOME' ? 'KEY OUTCOME' : 'INTERMEDIATE';
          const lines = wrapTextLines(n.label, 18, 2);
          return (
            <g
              key={n.id}
              style={{ cursor: 'pointer' }}
              onMouseMove={(e) =>
                showNodeTooltip(e, n.label, [
                  `Role: ${roleTag}`,
                  `Out-Degree: ${n.outDeg} (drives) | In-Degree: ${n.inDeg} (driven by)`,
                  ...(n.outLabels.length ? [`Drives: ${n.outLabels.join(', ')}`] : []),
                  ...(n.inLabels.length ? [`Driven by: ${n.inLabels.join(', ')}`] : []),
                ])
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={n.x - n.boxW / 2}
                y={n.y - n.boxH / 2}
                width={n.boxW}
                height={n.boxH}
                rx="10"
                fill="var(--viz-node-bg)"
                stroke={stroke}
                strokeWidth={n.role === 'INTERMEDIATE' ? '2' : '2.8'}
              />
              {lines.map((ln, li) => (
                <text
                  key={li}
                  x={n.x}
                  y={n.y - (lines.length === 1 ? 6 : 12) + li * 14}
                  fill="var(--text-main)"
                  fontSize="11.5"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {ln}
                </text>
              ))}
              {/* OUT | IN badge bar */}
              <rect
                x={n.x - 62}
                y={n.y + 8}
                width="124"
                height="19"
                rx="5"
                fill="var(--viz-bg)"
                stroke={stroke}
                strokeWidth="1.1"
              />
              <text
                x={n.x}
                y={n.y + 21}
                fill={stroke}
                fontSize="9.8"
                fontWeight="800"
                textAnchor="middle"
              >
                OUT: {n.outDeg}  |  IN: {n.inDeg}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const metrics =
    mode === 'AFFINITY'
      ? [
          { label: 'MODE', value: 'AFFINITY BOARD' },
          { label: 'THEMES', value: `${clusters.length}`, highlight: true },
          { label: 'IDEA CARDS', value: `${affinityLayout.totalCards}` },
        ]
      : [
          { label: 'FACTORS', value: `${relationsAnalysis.nodes.length}` },
          { label: 'ARROWS', value: `${relationsAnalysis.edges.length}` },
          { label: 'KEY DRIVERS', value: `${relationsAnalysis.driverCount}`, highlight: true },
          { label: 'KEY OUTCOMES', value: `${relationsAnalysis.outcomeCount}` },
        ];

  const legendItems =
    mode === 'AFFINITY'
      ? clusters.slice(0, 6).map((c, i) => ({
          label: c.title || `Theme ${i + 1}`,
          color: SERIES_COLORS[i % SERIES_COLORS.length],
        }))
      : [
          { label: 'Key Driver (High OUT)', color: 'var(--viz-optimal)' },
          { label: 'Key Outcome (High IN)', color: 'var(--viz-critical)' },
          { label: 'Intermediate Factor', color: 'var(--viz-series-2)' },
        ];

  const configData = {
    mode,
    problem,
    clusters,
    relNodes,
    relEdges,
  };

  return (
    <VisualEditorLayout
      controlsTitle="AFFINITY & RELATIONS"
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
                className={`pill-button ${mode === 'AFFINITY' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('AFFINITY');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.74rem', padding: '5px 8px' }}
              >
                AFFINITY
              </button>
              <button
                type="button"
                className={`pill-button ${mode === 'RELATIONS' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('RELATIONS');
                  setTooltip(null);
                }}
                style={{ flex: 1, fontSize: '0.74rem', padding: '5px 8px' }}
              >
                RELATIONS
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

          {mode === 'AFFINITY' ? (
            <div className="visual-control-group">
              <div className="visual-control-label">
                <span>CLUSTERS ({clusters.length}/6)</span>
                {clusters.length < 6 && (
                  <button
                    type="button"
                    onClick={addCluster}
                    className="pill-button"
                    style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                  >
                    + THEME
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '380px', overflowY: 'auto', paddingRight: '2px' }}>
                {clusters.map((col, ci) => (
                  <div
                    key={col.id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '8px',
                      background: 'var(--surface-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '3px',
                          background: SERIES_COLORS[ci % SERIES_COLORS.length],
                          flexShrink: 0,
                        }}
                      />
                      <input
                        type="text"
                        value={col.title}
                        onChange={(e) => renameCluster(col.id, e.target.value)}
                        className="pill-input"
                        style={{ flex: 1, minWidth: '80px', fontSize: '0.76rem', padding: '3px 6px', fontWeight: 700 }}
                        aria-label={`Cluster ${ci + 1} title`}
                      />
                      <button
                        type="button"
                        onClick={() => addCard(col.id)}
                        className="pill-button"
                        style={{ fontSize: '0.68rem', padding: '2px 6px' }}
                        title="Add idea card"
                      >
                        + CARD
                      </button>
                      {clusters.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeCluster(col.id)}
                          className="row-del-btn"
                          style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                          title="Delete theme cluster"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {col.cards.map((card, ki) => (
                      <div key={card.id} style={{ display: 'flex', flexDirection: 'column', gap: '3px', paddingLeft: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <input
                            type="text"
                            value={card.text}
                            onChange={(e) => updateCardText(col.id, card.id, e.target.value)}
                            className="pill-input"
                            style={{ flex: 1, minWidth: '70px', fontSize: '0.74rem', padding: '3px 6px' }}
                            aria-label={`Theme ${ci + 1} card ${ki + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => removeCard(col.id, card.id)}
                            className="row-del-btn"
                            style={{ padding: '2px 5px', fontSize: '0.68rem' }}
                            title="Delete card"
                          >
                            ✕
                          </button>
                        </div>
                        <select
                          value={col.id}
                          onChange={(e) => moveCardToCluster(col.id, card.id, e.target.value)}
                          className="pill-select"
                          style={{ fontSize: '0.68rem', padding: '2px 6px' }}
                          aria-label={`Move card ${card.text} to cluster`}
                        >
                          {clusters.map((dest) => (
                            <option key={dest.id} value={dest.id}>
                              Move to: {dest.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>FACTORS ({relNodes.length}/10)</span>
                  {relNodes.length < 10 && (
                    <button
                      type="button"
                      onClick={addRelNode}
                      className="pill-button"
                      style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                    >
                      + FACTOR
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '175px', overflowY: 'auto' }}>
                  {relNodes.map((n, idx) => (
                    <div key={n.id} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="text"
                        value={n.label}
                        onChange={(e) => updateRelNode(n.id, e.target.value)}
                        className="pill-input"
                        style={{ flex: 1, minWidth: '80px', fontSize: '0.75rem', padding: '3px 6px' }}
                        aria-label={`Factor ${idx + 1}`}
                      />
                      {relNodes.length > 3 && (
                        <button
                          type="button"
                          onClick={() => removeRelNode(n.id)}
                          className="row-del-btn"
                          style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                          title="Delete factor"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="visual-control-group">
                <span className="visual-control-label">ADD CAUSE → EFFECT ARROW</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <select
                      value={newEdgeFrom}
                      onChange={(e) => setNewEdgeFrom(e.target.value)}
                      className="pill-select"
                      style={{ flex: 1, minWidth: '70px', fontSize: '0.72rem' }}
                      aria-label="Cause factor"
                    >
                      {relNodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                    <span style={{ color: 'var(--text-dim)', fontWeight: 800 }}>→</span>
                    <select
                      value={newEdgeTo}
                      onChange={(e) => setNewEdgeTo(e.target.value)}
                      className="pill-select"
                      style={{ flex: 1, minWidth: '70px', fontSize: '0.72rem' }}
                      aria-label="Effect factor"
                    >
                      {relNodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={addRelEdge}
                    className="pill-button is-active"
                    style={{ fontSize: '0.72rem', padding: '4px 10px' }}
                  >
                    + ADD EDGE
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '140px', overflowY: 'auto', marginTop: '6px' }}>
                  {relationsAnalysis.edges.map((e) => (
                    <div
                      key={e.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        fontSize: '0.72rem',
                        color: 'var(--text-dim)',
                        padding: '3px 6px',
                        borderRadius: '5px',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {relationsAnalysis.posMap[e.from]?.label} → {relationsAnalysis.posMap[e.to]?.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRelEdge(e.id)}
                        className="row-del-btn"
                        style={{ padding: '1px 5px', fontSize: '0.68rem' }}
                        title="Remove arrow"
                      >
                        ✕
                      </button>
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
          title={mode === 'AFFINITY' ? 'AFFINITY DIAGRAM' : 'INTERRELATIONSHIP DIGRAPH'}
          moduleId="affinity-relations"
          exportPrefix={mode === 'AFFINITY' ? 'affinity_diagram' : 'relations_digraph'}
          viewBoxWidth={mode === 'AFFINITY' ? affinityLayout.W : relationsAnalysis.W}
          viewBoxHeight={mode === 'AFFINITY' ? affinityLayout.H : relationsAnalysis.H}
          statusBadge={mode === 'AFFINITY' ? `${affinityLayout.totalCards} CARDS` : `${relationsAnalysis.driverCount} DRIVERS`}
          statusVariant="optimal"
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) => (mode === 'AFFINITY' ? renderAffinitySvg(showGrid) : renderRelationsSvg(showGrid))}
        </DiagramCanvas>
      }
    />
  );
};

export default AffinityRelationsVisual;
