/**
 * Facility Layout & Assembly Line Balancing Engine (OM)
 * 1. PAIRWISE_EXCHANGE: From–To Material Handling & CRAFT-style Steepest-Descent Swaps
 * 2. LINE_BALANCING_RPW: Ranked Positional Weight (RPW) Workstation Assignment
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

export function solvePairwiseExchange({
  departments = [],
  flowMatrix = [],
  rows = 2,
  cols = 2,
  initialAssignment = null,
}) {
  const n = departments.length;
  const rCount = Math.floor(Number(rows));
  const cCount = Math.floor(Number(cols));
  if (n < 3 || n > 8) {
    return { error: 'Pairwise Exchange Layout supports between 3 and 8 departments.' };
  }
  if (!Number.isInteger(rCount) || !Number.isInteger(cCount) || rCount < 1 || cCount < 1 || rCount * cCount < n) {
    return { error: `Grid (${rCount}×${cCount}) must contain at least ${n} slots.` };
  }

  const labels = departments.map((d, i) => String(d || `D${i + 1}`).trim().toUpperCase());
  const F = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const v = i === j ? 0 : Number(flowMatrix[i]?.[j] ?? 0);
      if (!Number.isFinite(v) || v < 0) {
        return { error: `Flow between ${labels[i]} and ${labels[j]} must be non-negative.` };
      }
      row.push(v);
    }
    F.push(row);
  }

  // Slot rectilinear centroid coordinates
  const slotCoords = [];
  for (let r = 0; r < rCount; r++) {
    for (let c = 0; c < cCount; c++) {
      slotCoords.push({ slot: r * cCount + c, r, c });
    }
  }
  const slotDist = (s1, s2) =>
    Math.abs(slotCoords[s1].r - slotCoords[s2].r) + Math.abs(slotCoords[s1].c - slotCoords[s2].c);

  // deptAtSlot[slot] = deptIndex (-1 if empty)
  let assignment =
    Array.isArray(initialAssignment) && initialAssignment.length === n
      ? [...initialAssignment]
      : labels.map((_, i) => i); // dept i starts in slot i

  const evalCost = (assign) => {
    let total = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j) {
          total += F[i][j] * slotDist(assign[i], assign[j]);
        }
      }
    }
    return round(total);
  };

  const buildGridView = (assign) => {
    const grid = Array.from({ length: rCount }, () => new Array(cCount).fill('EMPTY'));
    assign.forEach((slotIdx, deptIdx) => {
      const sc = slotCoords[slotIdx];
      if (sc) grid[sc.r][sc.c] = labels[deptIdx];
    });
    return grid;
  };

  const initialCost = evalCost(assignment);
  let currentCost = initialCost;
  const iterations = [];
  let guard = 0;

  while (guard++ < 30) {
    let bestSwap = null;
    let bestNewCost = currentCost;
    const candidates = [];

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const trial = [...assignment];
        const tmp = trial[i];
        trial[i] = trial[j];
        trial[j] = tmp;
        const cost = evalCost(trial);
        const savings = round(currentCost - cost);
        candidates.push({
          pair: `${labels[i]} ↔ ${labels[j]}`,
          newCost: cost,
          savings,
        });
        if (cost < bestNewCost - 1e-7) {
          bestNewCost = cost;
          bestSwap = { d1: i, d2: j, cost, savings, nextAssign: trial };
        }
      }
    }

    if (!bestSwap) break;

    assignment = bestSwap.nextAssign;
    currentCost = bestSwap.cost;
    iterations.push({
      iteration: iterations.length + 1,
      swapped: `${labels[bestSwap.d1]} ↔ ${labels[bestSwap.d2]}`,
      newCost: bestSwap.cost,
      savings: bestSwap.savings,
      topCandidates: candidates.sort((a, b) => a.newCost - b.newCost).slice(0, 6),
      grid: buildGridView(assignment),
    });
  }

  const finalCost = currentCost;
  const reductionPct = initialCost > 0 ? round(((initialCost - finalCost) / initialCost) * 100, 2) : 0;

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Initial Block Layout & From–To Flow Matrix',
      description: `GRID ${rCount}×${cCount} · INITIAL MATERIAL HANDLING COST Z₀ = ${initialCost}`,
      labels,
      flowMatrix: F,
      rows: rCount,
      cols: cCount,
      initialGrid: buildGridView(
        Array.isArray(initialAssignment) && initialAssignment.length === n
          ? initialAssignment
          : labels.map((_, i) => i)
      ),
      initialCost,
    },
    ...iterations.map((it) => ({
      stepIndex: it.iteration + 1,
      type: 'EXCHANGE_ITERATION',
      title: `Pairwise Swap ${it.iteration}: ${it.swapped}`,
      description: `COST REDUCED TO ${it.newCost} (SAVINGS ΔZ = ${it.savings})`,
      ...it,
    })),
    {
      stepIndex: iterations.length + 2,
      type: 'FINAL_ANSWER',
      title: 'Optimal Local-Minimum Layout Summary',
      description: `FINAL COST = ${finalCost} (${reductionPct}% REDUCTION FROM ${initialCost})`,
      method: 'PAIRWISE_EXCHANGE',
      initialCost,
      finalCost,
      reductionPct,
      swapsCount: iterations.length,
      finalGrid: buildGridView(assignment),
      iterations,
    },
  ];

  return {
    method: 'PAIRWISE_EXCHANGE',
    initialCost,
    finalCost,
    reductionPct,
    swapsCount: iterations.length,
    finalGrid: buildGridView(assignment),
    iterations,
    steps,
  };
}

export function solveLineBalancingRPW({ tasks = [], cycleTime }) {
  const C = Number(cycleTime);
  if (!Number.isFinite(C) || C <= 0) {
    return { error: 'Cycle Time (C) must be a positive number (> 0).' };
  }
  if (!Array.isArray(tasks) || tasks.length < 2) {
    return { error: 'Assembly Line Balancing requires at least 2 work elements.' };
  }

  const clean = [];
  const seen = new Set();
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const id = String(t.task || '').trim().toUpperCase();
    if (!id) return { error: `Task row #${i + 1} requires a task ID.` };
    if (seen.has(id)) return { error: `Duplicate task ID "${id}".` };
    seen.add(id);

    const dur = Number(t.duration);
    if (!Number.isFinite(dur) || dur <= 0) {
      return { error: `Task "${id}" duration must be > 0.` };
    }
    if (dur > C + 1e-9) {
      return { error: `Task "${id}" duration (${dur}) exceeds Cycle Time (${C}). Increase Cycle Time or split the task.` };
    }
    const preds = Array.from(
      new Set(
        String(t.predecessor || '')
          .split(/[,;\s]+/)
          .map((p) => p.trim().toUpperCase())
          .filter((p) => p && p !== '-' && p !== 'NONE')
      )
    );
    clean.push({ task: id, duration: dur, predecessors: preds });
  }

  const taskMap = {};
  const successors = {};
  const inDegree = {};
  clean.forEach((t) => {
    taskMap[t.task] = t;
    successors[t.task] = [];
    inDegree[t.task] = 0;
  });

  for (const t of clean) {
    for (const p of t.predecessors) {
      if (!taskMap[p]) return { error: `Task "${t.task}" references unknown predecessor "${p}".` };
      if (p === t.task) return { error: `Task "${t.task}" cannot be its own predecessor.` };
      successors[p].push(t.task);
      inDegree[t.task]++;
    }
  }

  // Kahn's topological sort
  const queue = clean.filter((t) => inDegree[t.task] === 0).map((t) => t.task);
  const topo = [];
  while (queue.length > 0) {
    const u = queue.shift();
    topo.push(u);
    for (const v of successors[u]) {
      inDegree[v]--;
      if (inDegree[v] === 0) queue.push(v);
    }
  }
  if (topo.length < clean.length) {
    return { error: 'Circular precedence dependency detected in assembly tasks.' };
  }

  // Compute transitive descendants & RPW for each task
  const getDescendants = (start) => {
    const desc = new Set();
    const stack = [...successors[start]];
    while (stack.length > 0) {
      const cur = stack.pop();
      if (!desc.has(cur)) {
        desc.add(cur);
        stack.push(...successors[cur]);
      }
    }
    return desc;
  };

  const rpwList = clean
    .map((t) => {
      const desc = getDescendants(t.task);
      let rpw = t.duration;
      desc.forEach((d) => {
        rpw += taskMap[d].duration;
      });
      return {
        ...t,
        descendants: Array.from(desc),
        rpw: round(rpw),
      };
    })
    .sort((a, b) => b.rpw - a.rpw || b.duration - a.duration || a.task.localeCompare(b.task));

  // RPW Workstation assignment
  const unassigned = new Set(rpwList.map((r) => r.task));
  const assignedStation = {};
  const workstations = [];
  let stationIdx = 1;

  while (unassigned.size > 0) {
    let remainingTime = C;
    const stationTasks = [];

    let placed = true;
    while (placed) {
      placed = false;
      for (const item of rpwList) {
        if (!unassigned.has(item.task)) continue;
        const predsDone = item.predecessors.every((p) => !unassigned.has(p));
        if (predsDone && item.duration <= remainingTime + 1e-9) {
          stationTasks.push({ task: item.task, duration: item.duration, rpw: item.rpw });
          unassigned.delete(item.task);
          assignedStation[item.task] = stationIdx;
          remainingTime = round(remainingTime - item.duration);
          placed = true;
          break; // Re-scan from highest RPW after each assignment
        }
      }
    }

    const timeUsed = round(C - remainingTime);
    workstations.push({
      station: stationIdx,
      tasks: stationTasks,
      timeUsed,
      idleTime: round(C - timeUsed),
    });
    stationIdx++;
  }

  const totalTaskTime = round(clean.reduce((acc, t) => acc + t.duration, 0));
  const actualStations = workstations.length;
  const theoreticalMinStations = Math.ceil(totalTaskTime / C - 1e-9);
  const totalIdleTime = round(actualStations * C - totalTaskTime);
  const lineEfficiencyPct = round((totalTaskTime / (actualStations * C)) * 100, 2);
  const balanceDelayPct = round(100 - lineEfficiencyPct, 2);

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Assembly Tasks & Precedence Network',
      description: `CYCLE TIME C = ${C} · TOTAL WORK CONTENT ∑t = ${totalTaskTime}`,
      cycleTime: C,
      totalTaskTime,
      tasks: clean,
    },
    {
      stepIndex: 2,
      type: 'RPW_RANKING',
      title: 'Ranked Positional Weight (RPW) Calculation',
      description: 'RPWᵢ = tᵢ + ∑ t_descendants · SORTED DESCENDING',
      rpwList,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Workstation Assignments & Line Efficiency',
      description: `${actualStations} STATIONS USED (N_min = ${theoreticalMinStations}) · EFFICIENCY = ${lineEfficiencyPct}%`,
      method: 'LINE_BALANCING_RPW',
      cycleTime: C,
      totalTaskTime,
      theoreticalMinStations,
      actualStations,
      totalIdleTime,
      lineEfficiencyPct,
      balanceDelayPct,
      workstations,
    },
  ];

  return {
    method: 'LINE_BALANCING_RPW',
    cycleTime: C,
    totalTaskTime,
    theoreticalMinStations,
    actualStations,
    totalIdleTime,
    lineEfficiencyPct,
    balanceDelayPct,
    rpwList,
    workstations,
    steps,
  };
}
