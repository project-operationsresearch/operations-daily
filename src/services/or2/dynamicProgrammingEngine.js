/**
 * Dynamic Programming Engine (OR II)
 * Supports Backward (N -> 1) and Forward (1 -> N) Bellman Recursion across:
 * 1. STAGECOACH (Shortest/Longest Stage Network)
 * 2. KNAPSACK (0/1 and Unbounded Integer Knapsack)
 * 3. RESOURCE ALLOCATION (Discrete Resource Allocation across Stages)
 */

function toNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

const normDir = (d) => (String(d || 'BACKWARD').toUpperCase() === 'FORWARD' ? 'FORWARD' : 'BACKWARD');

/**
 * 1. Stagecoach / Multi-Stage Network DP
 */
export function solveStagecoachDP({ stages = [], edges = [], isMax = false, direction = 'BACKWARD' }) {
  if (!Array.isArray(stages) || stages.length < 2) {
    return { error: 'Stagecoach DP requires at least 2 stages (Origin stage and Terminal stage).' };
  }
  const cleanStages = stages.map((st, idx) =>
    (Array.isArray(st) ? st : [])
      .map((s) => String(s || '').trim().toUpperCase())
      .filter(Boolean)
      .map((s) => s || `S${idx + 1}`)
  );
  if (cleanStages.some((st) => st.length === 0)) {
    return { error: 'Every stage must contain at least one state node.' };
  }

  const dir = normDir(direction);
  const nodeStage = new Map();
  cleanStages.forEach((st, idx) => {
    st.forEach((node) => nodeStage.set(node, idx));
  });

  const edgeMap = new Map();
  const revEdgeMap = new Map();
  for (const e of edges || []) {
    const from = String(e.from || '').trim().toUpperCase();
    const to = String(e.to || '').trim().toUpperCase();
    const cost = toNum(e.cost, NaN);
    if (!from || !to || !Number.isFinite(cost)) continue;
    const sf = nodeStage.get(from);
    const st = nodeStage.get(to);
    if (sf === undefined || st === undefined || st !== sf + 1) continue;
    if (!edgeMap.has(from)) edgeMap.set(from, new Map());
    edgeMap.get(from).set(to, cost);
    if (!revEdgeMap.has(to)) revEdgeMap.set(to, new Map());
    revEdgeMap.get(to).set(from, cost);
  }

  const numStages = cleanStages.length;
  const f = new Map();
  const bestDecision = new Map();

  const steps = [];
  steps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'Problem Formulation & Stage Network',
    description: `DYNAMIC PROGRAMMING — STAGECOACH (${isMax ? 'MAXIMIZE' : 'MINIMIZE'} · ${dir} RECURSION) ACROSS ${numStages} STAGES`,
    method: 'STAGECOACH',
    direction: dir,
    isMax,
    stages: cleanStages,
    edges: (edges || []).map((e) => ({
      from: String(e.from || '').trim().toUpperCase(),
      to: String(e.to || '').trim().toUpperCase(),
      cost: toNum(e.cost, 0),
    })),
  });

  let globalBest = isMax ? -Infinity : Infinity;
  const optimalPaths = [];

  if (dir === 'FORWARD') {
    for (const startNode of cleanStages[0]) {
      f.set(startNode, 0);
      bestDecision.set(startNode, []);
    }

    for (let sIdx = 1; sIdx < numStages; sIdx++) {
      const currentNodes = cleanStages[sIdx];
      const prevNodes = cleanStages[sIdx - 1];
      const rows = [];

      for (const s of currentNodes) {
        const incoming = revEdgeMap.get(s) || new Map();
        const cells = [];
        let bestVal = isMax ? -Infinity : Infinity;
        let chosen = [];

        for (const x of prevNodes) {
          if (!incoming.has(x) || !Number.isFinite(f.get(x))) {
            cells.push({ nextState: x, transitionCost: null, futureCost: null, total: null });
            continue;
          }
          const c = incoming.get(x);
          const fx = f.get(x);
          const total = Number((c + fx).toFixed(6));
          cells.push({ nextState: x, transitionCost: c, futureCost: fx, total });

          const better = isMax ? total > bestVal + 1e-9 : total < bestVal - 1e-9;
          const tied = Math.abs(total - bestVal) <= 1e-9;
          if (better) {
            bestVal = total;
            chosen = [x];
          } else if (tied) {
            chosen.push(x);
          }
        }

        f.set(s, bestVal);
        bestDecision.set(s, chosen);
        rows.push({
          state: s,
          cells,
          bestValue: Number.isFinite(bestVal) ? bestVal : null,
          optimalDecisions: chosen,
        });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'DP_STAGE_TABLE',
        title: `Stage ${sIdx + 1} Forward Recursion (n = ${sIdx + 1})`,
        description: `BELLMAN EQUATION: f_${sIdx + 1}(s) = ${isMax ? 'max' : 'min'} { c(x, s) + f_${sIdx}(x) }`,
        direction: dir,
        stageNumber: sIdx + 1,
        nextStates: prevNodes,
        decisionStates: prevNodes,
        rows,
      });
    }

    const terminalNodes = cleanStages[numStages - 1];
    for (const sEnd of terminalNodes) {
      const v = f.get(sEnd);
      if (!Number.isFinite(v)) continue;
      if ((isMax && v > globalBest) || (!isMax && v < globalBest)) {
        globalBest = v;
      }
    }

    if (!Number.isFinite(globalBest)) {
      return { error: 'No valid path connects Stage 1 to the Terminal Stage. Verify stage transitions and edge names.' };
    }

    const dfsBack = (node, revPath) => {
      const prevs = bestDecision.get(node) || [];
      if (prevs.length === 0) {
        optimalPaths.push([...revPath].reverse());
        return;
      }
      for (const pv of prevs) {
        dfsBack(pv, [...revPath, pv]);
      }
    };

    for (const sEnd of terminalNodes) {
      if (Math.abs((f.get(sEnd) ?? Infinity) - globalBest) <= 1e-9) {
        dfsBack(sEnd, [sEnd]);
      }
    }
  } else {
    for (const terminalNode of cleanStages[numStages - 1]) {
      f.set(terminalNode, 0);
      bestDecision.set(terminalNode, []);
    }

    for (let sIdx = numStages - 2; sIdx >= 0; sIdx--) {
      const currentNodes = cleanStages[sIdx];
      const nextNodes = cleanStages[sIdx + 1];
      const rows = [];

      for (const s of currentNodes) {
        const transitions = edgeMap.get(s) || new Map();
        const cells = [];
        let bestVal = isMax ? -Infinity : Infinity;
        let chosen = [];

        for (const x of nextNodes) {
          if (!transitions.has(x) || !Number.isFinite(f.get(x))) {
            cells.push({ nextState: x, transitionCost: null, futureCost: null, total: null });
            continue;
          }
          const c = transitions.get(x);
          const fx = f.get(x);
          const total = Number((c + fx).toFixed(6));
          cells.push({ nextState: x, transitionCost: c, futureCost: fx, total });

          const better = isMax ? total > bestVal + 1e-9 : total < bestVal - 1e-9;
          const tied = Math.abs(total - bestVal) <= 1e-9;
          if (better) {
            bestVal = total;
            chosen = [x];
          } else if (tied) {
            chosen.push(x);
          }
        }

        f.set(s, bestVal);
        bestDecision.set(s, chosen);
        rows.push({
          state: s,
          cells,
          bestValue: Number.isFinite(bestVal) ? bestVal : null,
          optimalDecisions: chosen,
        });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'DP_STAGE_TABLE',
        title: `Stage ${sIdx + 1} Backward Recursion (n = ${sIdx + 1})`,
        description: `BELLMAN EQUATION: f_${sIdx + 1}(s) = ${isMax ? 'max' : 'min'} { c(s, x) + f_${sIdx + 2}(x) }`,
        direction: dir,
        stageNumber: sIdx + 1,
        nextStates: nextNodes,
        decisionStates: nextNodes,
        rows,
      });
    }

    const startNodes = cleanStages[0];
    for (const s0 of startNodes) {
      const v = f.get(s0);
      if (!Number.isFinite(v)) continue;
      if ((isMax && v > globalBest) || (!isMax && v < globalBest)) {
        globalBest = v;
      }
    }

    if (!Number.isFinite(globalBest)) {
      return { error: 'No valid path connects Stage 1 to the Terminal Stage. Verify stage transitions and edge names.' };
    }

    const dfsPath = (node, path) => {
      const nexts = bestDecision.get(node) || [];
      if (nexts.length === 0) {
        optimalPaths.push([...path]);
        return;
      }
      for (const nx of nexts) {
        dfsPath(nx, [...path, nx]);
      }
    };

    for (const s0 of startNodes) {
      if (Math.abs((f.get(s0) ?? Infinity) - globalBest) <= 1e-9) {
        dfsPath(s0, [s0]);
      }
    }
  }

  const finalSummary = {
    method: 'STAGECOACH',
    direction: dir,
    isMax,
    optimalValue: Number(globalBest.toFixed(6)),
    optimalPaths,
    primaryPath: optimalPaths[0] || [],
    stages: cleanStages,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Final Optimal Policy & Path',
    description: `OPTIMAL MULTI-STAGE POLICY EXTRACTED VIA ${dir} RECURSION`,
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps,
  };
}

/**
 * 2. Knapsack DP (0/1 or Unbounded Integer)
 */
export function solveKnapsackDP({ capacity = 5, items = [], allowMultiple = false, direction = 'BACKWARD' }) {
  const W = Math.floor(toNum(capacity, -1));
  if (!Number.isInteger(W) || W < 1 || W > 50) {
    return { error: 'Knapsack capacity W must be an integer between 1 and 50.' };
  }
  if (!Array.isArray(items) || items.length === 0) {
    return { error: 'Please define at least 1 knapsack item.' };
  }

  const cleanItems = items.map((it, idx) => ({
    name: String(it.name || `Item ${idx + 1}`).trim().toUpperCase(),
    weight: Math.floor(toNum(it.weight, 0)),
    value: toNum(it.value, 0),
  }));

  for (const it of cleanItems) {
    if (!Number.isInteger(it.weight) || it.weight < 1) {
      return { error: `Item "${it.name}" weight must be a positive integer (>= 1).` };
    }
    if (!Number.isFinite(it.value) || it.value < 0) {
      return { error: `Item "${it.name}" value must be non-negative.` };
    }
  }

  const dir = normDir(direction);
  const n = cleanItems.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(W + 1).fill(0));
  const choice = Array.from({ length: n + 1 }, () => new Array(W + 1).fill(0));

  const steps = [];
  steps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'Knapsack Formulation',
    description: `${allowMultiple ? 'UNBOUNDED INTEGER' : '0/1'} KNAPSACK DP (CAPACITY W = ${W} · ${dir} RECURSION)`,
    method: allowMultiple ? 'KNAPSACK_UNBOUNDED' : 'KNAPSACK_01',
    direction: dir,
    capacity: W,
    allowMultiple,
    items: cleanItems,
  });

  const selectedItems = [];
  let totalWeightUsed = 0;
  let optimalRaw;

  if (dir === 'FORWARD') {
    for (let i = 1; i <= n; i++) {
      const { name, weight, value } = cleanItems[i - 1];
      const rowEntries = [];
      for (let w = 0; w <= W; w++) {
        let best = dp[i - 1][w];
        let bestK = 0;
        const maxK = allowMultiple ? Math.floor(w / weight) : w >= weight ? 1 : 0;

        for (let k = 1; k <= maxK; k++) {
          const candidate = Number((k * value + dp[i - 1][w - k * weight]).toFixed(6));
          if (candidate > best + 1e-9) {
            best = candidate;
            bestK = k;
          }
        }
        dp[i][w] = best;
        choice[i][w] = bestK;
        rowEntries.push({ w, val: best, qty: bestK });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'KNAPSACK_STAGE',
        title: `Forward Stage ${i}: Evaluate ${name} (w=${weight}, v=${value})`,
        description: allowMultiple
          ? `f_${i}(w) = max_{0 <= k <= floor(w/${weight})} { ${value}·k + f_${i - 1}(w - ${weight}k) }`
          : `f_${i}(w) = max { f_${i - 1}(w), ${value} + f_${i - 1}(w - ${weight}) }`,
        direction: dir,
        itemIndex: i,
        item: cleanItems[i - 1],
        capacities: Array.from({ length: W + 1 }, (_, w) => w),
        rowEntries,
      });
    }

    let remW = W;
    for (let i = n; i >= 1; i--) {
      const k = choice[i][remW];
      if (k > 0) {
        const it = cleanItems[i - 1];
        selectedItems.unshift({
          name: it.name,
          quantity: k,
          weight: it.weight,
          value: it.value,
          subtotalWeight: k * it.weight,
          subtotalValue: Number((k * it.value).toFixed(6)),
        });
        totalWeightUsed += k * it.weight;
        remW -= k * it.weight;
      }
    }
    optimalRaw = dp[n][W];
  } else {
    // Backward recursion: i = n-1 down to 0 (stageNum = i + 1, boundary dp[n] = 0)
    for (let i = n - 1; i >= 0; i--) {
      const stageNum = i + 1;
      const { name, weight, value } = cleanItems[i];
      const rowEntries = [];
      for (let w = 0; w <= W; w++) {
        let best = dp[i + 1][w];
        let bestK = 0;
        const maxK = allowMultiple ? Math.floor(w / weight) : w >= weight ? 1 : 0;

        for (let k = 1; k <= maxK; k++) {
          const candidate = Number((k * value + dp[i + 1][w - k * weight]).toFixed(6));
          if (candidate > best + 1e-9) {
            best = candidate;
            bestK = k;
          }
        }
        dp[i][w] = best;
        choice[i][w] = bestK;
        rowEntries.push({ w, val: best, qty: bestK });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'KNAPSACK_STAGE',
        title: `Backward Stage ${stageNum}: Evaluate ${name} (w=${weight}, v=${value})`,
        description: allowMultiple
          ? `f_${stageNum}(w) = max_{0 <= k <= floor(w/${weight})} { ${value}·k + f_${stageNum + 1}(w - ${weight}k) }`
          : `f_${stageNum}(w) = max { f_${stageNum + 1}(w), ${value} + f_${stageNum + 1}(w - ${weight}) }`,
        direction: dir,
        itemIndex: stageNum,
        item: cleanItems[i],
        capacities: Array.from({ length: W + 1 }, (_, w) => w),
        rowEntries,
      });
    }

    let remW = W;
    for (let i = 0; i < n; i++) {
      const k = choice[i][remW];
      if (k > 0) {
        const it = cleanItems[i];
        selectedItems.push({
          name: it.name,
          quantity: k,
          weight: it.weight,
          value: it.value,
          subtotalWeight: k * it.weight,
          subtotalValue: Number((k * it.value).toFixed(6)),
        });
        totalWeightUsed += k * it.weight;
        remW -= k * it.weight;
      }
    }
    optimalRaw = dp[0][W];
  }

  const finalSummary = {
    method: allowMultiple ? 'KNAPSACK_UNBOUNDED' : 'KNAPSACK_01',
    direction: dir,
    capacity: W,
    allowMultiple,
    optimalValue: Number(optimalRaw.toFixed(6)),
    totalWeightUsed,
    remainingCapacity: W - totalWeightUsed,
    selectedItems,
    dpTable: dp,
    items: cleanItems,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Optimal Knapsack Selection',
    description: `OPTIMAL ITEM QUANTITIES EXTRACTED VIA ${dir} RECURSION`,
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps,
  };
}

/**
 * 3. Resource Allocation DP
 * Distributes `totalUnits` (0..R) across N stages given payoffMatrix[stageIdx][units]
 */
export function solveResourceAllocationDP({ totalUnits = 4, stageNames = [], payoffMatrix = [], direction = 'BACKWARD' }) {
  const R = Math.floor(toNum(totalUnits, -1));
  if (!Number.isInteger(R) || R < 1 || R > 20) {
    return { error: 'Total resource units R must be an integer between 1 and 20.' };
  }
  const N = payoffMatrix.length;
  if (N < 1) {
    return { error: 'At least 1 stage/activity is required for Resource Allocation DP.' };
  }

  const dir = normDir(direction);
  const labels = Array.from({ length: N }, (_, i) =>
    String(stageNames[i] || `Stage ${i + 1}`).trim().toUpperCase()
  );

  const g = payoffMatrix.map((row) =>
    Array.from({ length: R + 1 }, (_, u) => toNum(row?.[u], 0))
  );

  const dp = Array.from({ length: N + 1 }, () => new Array(R + 1).fill(0));
  const allocChoice = Array.from({ length: N + 1 }, () => new Array(R + 1).fill(0));

  const steps = [];
  steps.push({
    stepIndex: 1,
    type: 'GIVEN',
    title: 'Resource Allocation Payoff Matrix',
    description: `ALLOCATE ${R} RESOURCE UNITS ACROSS ${N} STAGES (${dir} RECURSION) TO MAXIMIZE RETURN`,
    method: 'RESOURCE_ALLOCATION',
    direction: dir,
    totalUnits: R,
    stageNames: labels,
    payoffMatrix: g,
  });

  const allocations = [];
  let optimalRaw;

  if (dir === 'FORWARD') {
    for (let s = 0; s < N; s++) {
      const stageRows = [];
      for (let avail = 0; avail <= R; avail++) {
        let best = -Infinity;
        let bestX = 0;
        const candidates = [];
        for (let x = 0; x <= avail; x++) {
          const val = Number((g[s][x] + dp[s][avail - x]).toFixed(6));
          candidates.push({ x, returnVal: g[s][x], futureVal: dp[s][avail - x], total: val });
          if (val > best + 1e-9) {
            best = val;
            bestX = x;
          }
        }
        dp[s + 1][avail] = best;
        allocChoice[s + 1][avail] = bestX;
        stageRows.push({ available: avail, bestVal: best, bestX, candidates });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'RESOURCE_STAGE',
        title: `Forward Stage ${s + 1}: ${labels[s]}`,
        description: `f_${s + 1}(s) = max_{0 <= x <= s} { g_${s + 1}(x) + f_${s}(s - x) }`,
        direction: dir,
        stageIndex: s + 1,
        stageName: labels[s],
        rows: stageRows,
      });
    }

    let rem = R;
    for (let s = N - 1; s >= 0; s--) {
      const x = allocChoice[s + 1][rem];
      allocations.unshift({
        stage: labels[s],
        units: x,
        payoff: g[s][x],
      });
      rem -= x;
    }
    optimalRaw = dp[N][R];
  } else {
    // Backward recursion from stage N down to 1 (stored in dp[sIdx][avail])
    for (let s = N - 1; s >= 0; s--) {
      const stageRows = [];
      for (let avail = 0; avail <= R; avail++) {
        let best = -Infinity;
        let bestX = 0;
        const candidates = [];
        for (let x = 0; x <= avail; x++) {
          const val = Number((g[s][x] + dp[s + 1][avail - x]).toFixed(6));
          candidates.push({ x, returnVal: g[s][x], futureVal: dp[s + 1][avail - x], total: val });
          if (val > best + 1e-9) {
            best = val;
            bestX = x;
          }
        }
        dp[s][avail] = best;
        allocChoice[s][avail] = bestX;
        stageRows.push({ available: avail, bestVal: best, bestX, candidates });
      }

      steps.push({
        stepIndex: steps.length + 1,
        type: 'RESOURCE_STAGE',
        title: `Backward Stage ${s + 1}: ${labels[s]}`,
        description: `f_${s + 1}(s) = max_{0 <= x <= s} { g_${s + 1}(x) + f_${s + 2}(s - x) }`,
        direction: dir,
        stageIndex: s + 1,
        stageName: labels[s],
        rows: stageRows,
      });
    }

    let rem = R;
    for (let s = 0; s < N; s++) {
      const x = allocChoice[s][rem];
      allocations.push({
        stage: labels[s],
        units: x,
        payoff: g[s][x],
      });
      rem -= x;
    }
    optimalRaw = dp[0][R];
  }

  const finalSummary = {
    method: 'RESOURCE_ALLOCATION',
    direction: dir,
    totalUnits: R,
    optimalValue: Number(optimalRaw.toFixed(6)),
    allocations,
    stageNames: labels,
  };

  steps.push({
    stepIndex: steps.length + 1,
    type: 'FINAL_ANSWER',
    title: 'Optimal Resource Allocation Plan',
    description: `OPTIMAL RESOURCE DISTRIBUTION EXTRACTED VIA ${dir} RECURSION`,
    ...finalSummary,
  });

  return {
    ...finalSummary,
    steps,
  };
}
