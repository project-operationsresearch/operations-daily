/**
 * graphLayoutEngine.js
 * Deterministic layered DAG layout (Kahn + barycenter crossing reduction),
 * circular graph layout, and SVG path routing (curved bidirectional arcs & self-loops).
 */

/**
 * Computes left-to-right layered positions for a DAG (PERT/CPM, Decision Tree, Why-Why).
 */
export function layoutLayeredDAG(nodes = [], edges = [], options = {}) {
  const {
    startX = 95,
    startY = 70,
    layerGap = 190,
    nodeGap = 110,
    minHeight = 460,
  } = options;

  if (nodes.length === 0) return { positions: {}, width: 880, height: minHeight };

  const nodeIds = nodes.map((n) => n.id);
  const inDeg = new Map(nodeIds.map((id) => [id, 0]));
  const adj = new Map(nodeIds.map((id) => [id, []]));
  const preds = new Map(nodeIds.map((id) => [id, []]));

  edges.forEach(({ from, to }) => {
    if (inDeg.has(from) && inDeg.has(to) && from !== to) {
      adj.get(from).push(to);
      preds.get(to).push(from);
      inDeg.set(to, inDeg.get(to) + 1);
    }
  });

  // Kahn's topological order + longest-path layer assignment
  const queue = [];
  const level = new Map();
  inDeg.forEach((deg, id) => {
    if (deg === 0) {
      queue.push(id);
      level.set(id, 0);
    }
  });

  const order = [];
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    order.push(u);
    const uLvl = level.get(u) ?? 0;
    for (const v of adj.get(u) || []) {
      level.set(v, Math.max(level.get(v) ?? 0, uLvl + 1));
      const nextDeg = inDeg.get(v) - 1;
      inDeg.set(v, nextDeg);
      if (nextDeg === 0) queue.push(v);
    }
  }

  // Fallback for any cyclic nodes
  nodeIds.forEach((id, idx) => {
    if (!level.has(id)) {
      level.set(id, idx % 4);
      order.push(id);
    }
  });

  // Group into layers
  const maxLayer = Math.max(0, ...Array.from(level.values()));
  const layers = Array.from({ length: maxLayer + 1 }, () => []);
  order.forEach((id) => {
    layers[level.get(id) ?? 0].push(id);
  });

  // Simple barycenter ordering sweep to minimize crossings
  for (let sweep = 0; sweep < 2; sweep++) {
    for (let l = 1; l < layers.length; l++) {
      const prevRank = new Map(layers[l - 1].map((id, idx) => [id, idx]));
      layers[l].sort((a, b) => {
        const pa = preds.get(a).filter((p) => prevRank.has(p));
        const pb = preds.get(b).filter((p) => prevRank.has(p));
        const avgA = pa.length ? pa.reduce((s, p) => s + prevRank.get(p), 0) / pa.length : 0;
        const avgB = pb.length ? pb.reduce((s, p) => s + prevRank.get(p), 0) / pb.length : 0;
        return avgA - avgB;
      });
    }
  }

  const maxPerLayer = Math.max(1, ...layers.map((l) => l.length));
  const totalHeight = Math.max(minHeight, startY * 2 + (maxPerLayer - 1) * nodeGap);
  const totalWidth = Math.max(880, startX * 2 + maxLayer * layerGap);

  const positions = {};
  layers.forEach((ids, lIdx) => {
    const x = startX + lIdx * layerGap;
    const layerSpan = (ids.length - 1) * nodeGap;
    const topY = (totalHeight - layerSpan) / 2;
    ids.forEach((id, rIdx) => {
      positions[id] = { x, y: topY + rIdx * nodeGap };
    });
  });

  return { positions, width: totalWidth, height: totalHeight };
}

/**
 * Circular / oval initial layout for Markov Chains and Network Flow graphs.
 */
export function layoutCircularGraph(nodes = [], cx = 440, cy = 265, rx = 250, ry = 175) {
  const positions = {};
  const n = nodes.length;
  if (n === 0) return positions;
  if (n === 1) {
    positions[nodes[0].id] = { x: cx, y: cy };
    return positions;
  }
  nodes.forEach((node, idx) => {
    const angle = -Math.PI + (2 * Math.PI * idx) / n;
    positions[node.id] = {
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
    };
  });
  return positions;
}

/**
 * Builds clean SVG path + label anchor for directed edges, bidirectional curved edges, or self-loops.
 */
export function buildEdgePath(fromPos, toPos, options = {}) {
  const {
    curved = false,
    curveOffset = 34,
    startRadius = 24,
    endRadius = 26,
    isSelfLoop = false,
    loopAngle = -Math.PI / 2,
  } = options;

  if (!fromPos || !toPos) return null;

  if (isSelfLoop) {
    const r = startRadius;
    const a1 = loopAngle - 0.55;
    const a2 = loopAngle + 0.55;
    const sx = fromPos.x + r * Math.cos(a1);
    const sy = fromPos.y + r * Math.sin(a1);
    const ex = fromPos.x + (r + 3) * Math.cos(a2);
    const ey = fromPos.y + (r + 3) * Math.sin(a2);
    const ctrlR = r + 58;
    const cx = fromPos.x + ctrlR * Math.cos(loopAngle);
    const cy = fromPos.y + ctrlR * Math.sin(loopAngle);
    return {
      d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      labelX: fromPos.x + (r + 42) * Math.cos(loopAngle),
      labelY: fromPos.y + (r + 42) * Math.sin(loopAngle),
    };
  }

  const dx = toPos.x - fromPos.x;
  const dy = toPos.y - fromPos.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  // Normal perpendicular vector
  const nx = -uy;
  const ny = ux;

  const sx = fromPos.x + ux * startRadius;
  const sy = fromPos.y + uy * startRadius;
  const ex = toPos.x - ux * endRadius;
  const ey = toPos.y - uy * endRadius;

  if (!curved) {
    return {
      d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      labelX: (sx + ex) / 2 + nx * 12,
      labelY: (sy + ey) / 2 + ny * 12,
    };
  }

  const midX = (fromPos.x + toPos.x) / 2 + nx * curveOffset;
  const midY = (fromPos.y + toPos.y) / 2 + ny * curveOffset;

  // Adjust start/end angles slightly toward control point
  const saAngle = Math.atan2(midY - fromPos.y, midX - fromPos.x);
  const eaAngle = Math.atan2(midY - toPos.y, midX - toPos.x);
  const csx = fromPos.x + startRadius * Math.cos(saAngle);
  const csy = fromPos.y + startRadius * Math.sin(saAngle);
  const cex = toPos.x + endRadius * Math.cos(eaAngle);
  const cey = toPos.y + endRadius * Math.sin(eaAngle);

  // Midpoint of quadratic Bezier at t=0.5
  const lx = 0.25 * csx + 0.5 * midX + 0.25 * cex;
  const ly = 0.25 * csy + 0.5 * midY + 0.25 * cey;

  return {
    d: `M ${csx.toFixed(1)} ${csy.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${cex.toFixed(1)} ${cey.toFixed(1)}`,
    labelX: lx + nx * 10,
    labelY: ly + ny * 10,
  };
}
