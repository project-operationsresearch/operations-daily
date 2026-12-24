/**
 * specialSolversEngine.js
 * Hardened Operations Research Algorithms for the 5 Special Purpose Models:
 * 1. Transportation Problem (North-West Corner, Minimum Entry / Least Cost, VAM with Max support, Stepping Stone Optimality)
 * 2. Assignment Problem (True Kuhn-Munkres / Hungarian Method with Line Covering & Rectangular Dummy Support)
 * 3. Shortest Route / Path (Dijkstra's Algorithm with Self-Loop, Parallel-Edge & Disconnected Guards)
 * 4. Network Flow (Edmonds-Karp Max Flow / Min Cut with Authoritative Net Arc Flow Accounting)
 * 5. Project Scheduling (PERT / CPM with Kahn's Topological Sort, Deterministic Cycle Detection & Strict Ordering)
 */

/* =========================================================================
   1. TRANSPORTATION PROBLEM
   ========================================================================= */

function findClosedSteppingStoneLoop(startR, startC, isBasic, rows, cols) {
  // Alternating horizontal/vertical DFS through basic cells back to (startR, startC)
  const path = [[startR, startC]];

  function dfs(r, c, moveHorizontal) {
    if (moveHorizontal) {
      for (let nc = 0; nc < cols; nc++) {
        if (nc === c) continue;
        if (r === startR && nc === startC && path.length >= 4) {
          return true;
        }
        if (isBasic[r][nc] && !path.some(([pr, pc]) => pr === r && pc === nc)) {
          path.push([r, nc]);
          if (dfs(r, nc, false)) return true;
          path.pop();
        }
      }
    } else {
      for (let nr = 0; nr < rows; nr++) {
        if (nr === r) continue;
        if (nr === startR && c === startC && path.length >= 4) {
          return true;
        }
        if (isBasic[nr][c] && !path.some(([pr, pc]) => pr === nr && pc === c)) {
          path.push([nr, c]);
          if (dfs(nr, c, true)) return true;
          path.pop();
        }
      }
    }
    return false;
  }

  if (dfs(startR, startC, true)) return [...path];
  path.length = 1;
  if (dfs(startR, startC, false)) return [...path];
  return null;
}

function ensureNonDegenerateBasis(isBasic, workCost, rows, cols) {
  const targetBasisSize = rows + cols - 1;
  let currentBasis = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isBasic[r][c]) currentBasis++;
    }
  }

  if (currentBasis >= targetBasisSize) return;

  // Add zero-allocation basic cells (lowest workCost first) that do not form a cycle
  const candidates = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isBasic[r][c]) {
        candidates.push({ r, c, cost: workCost[r][c] });
      }
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);

  for (const cand of candidates) {
    if (currentBasis >= targetBasisSize) break;
    const loop = findClosedSteppingStoneLoop(cand.r, cand.c, isBasic, rows, cols);
    if (!loop) {
      isBasic[cand.r][cand.c] = true;
      currentBasis++;
    }
  }
}

export function solveTransportation({
  costMatrix,
  supply,
  demand,
  method = 'NORTH-WEST CORNER',
  isMax = false,
}) {
  if (!Array.isArray(supply) || !Array.isArray(demand) || supply.length === 0 || demand.length === 0) {
    return { error: 'Supply and demand arrays cannot be empty.' };
  }
  const m = supply.length;
  const n = demand.length;

  const parsedSupply = [];
  for (let i = 0; i < m; i++) {
    const raw = supply[i];
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { error: `Supply entry for O${i + 1} cannot be blank.` };
    }
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) {
      return { error: `Supply entry for O${i + 1} must be a non-negative number.` };
    }
    parsedSupply.push(val);
  }

  const parsedDemand = [];
  for (let j = 0; j < n; j++) {
    const raw = demand[j];
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { error: `Demand entry for D${j + 1} cannot be blank.` };
    }
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) {
      return { error: `Demand entry for D${j + 1} must be a non-negative number.` };
    }
    parsedDemand.push(val);
  }

  const parsedCost = [];
  for (let i = 0; i < m; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const raw = costMatrix?.[i]?.[j];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return { error: `Cost entry at (O${i + 1}, D${j + 1}) cannot be blank.` };
      }
      const val = Number(raw);
      if (!Number.isFinite(val)) {
        return { error: `Cost entry at (O${i + 1}, D${j + 1}) must be a valid finite number.` };
      }
      row.push(val);
    }
    parsedCost.push(row);
  }

  const totalSupply = parsedSupply.reduce((a, b) => a + b, 0);
  const totalDemand = parsedDemand.reduce((a, b) => a + b, 0);

  if (totalSupply <= 0 || totalDemand <= 0) {
    return { error: 'Total supply and total demand must be positive numbers.' };
  }

  let balancedCost = parsedCost.map((row) => [...row]);
  let balancedSupply = [...parsedSupply];
  let balancedDemand = [...parsedDemand];
  let dummyAdded = null;

  if (totalSupply > totalDemand) {
    const diff = totalSupply - totalDemand;
    dummyAdded = { type: 'DESTINATION', amount: diff, name: `Dummy D${n + 1}` };
    for (let i = 0; i < m; i++) {
      balancedCost[i].push(0);
    }
    balancedDemand.push(diff);
  } else if (totalDemand > totalSupply) {
    const diff = totalDemand - totalSupply;
    dummyAdded = { type: 'SOURCE', amount: diff, name: `Dummy O${m + 1}` };
    balancedCost.push(new Array(n).fill(0));
    balancedSupply.push(diff);
  }

  const rows = balancedSupply.length;
  const cols = balancedDemand.length;

  // Working cost matrix: for maximization, transform to opportunity loss (maxVal - c_ij)
  let maxMatrixVal = -Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (balancedCost[r][c] > maxMatrixVal) maxMatrixVal = balancedCost[r][c];
    }
  }
  const workCost = isMax
    ? balancedCost.map((row) => row.map((v) => maxMatrixVal - v))
    : balancedCost.map((row) => [...row]);

  const allocations = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const isBasic = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const steps = [];

  const remSupply = [...balancedSupply];
  const remDemand = [...balancedDemand];
  const normMethod = String(method || '').toUpperCase();

  const runVamInitialBfs = (labelPrefix = 'VAM') => {
    const rowActive = new Array(rows).fill(true);
    const colActive = new Array(cols).fill(true);

    while (rowActive.some(Boolean) && colActive.some(Boolean)) {
      const rowPenalties = [];
      for (let r = 0; r < rows; r++) {
        if (!rowActive[r]) {
          rowPenalties.push(-1);
          continue;
        }
        const avail = [];
        for (let c = 0; c < cols; c++) {
          if (colActive[c]) avail.push(workCost[r][c]);
        }
        avail.sort((a, b) => a - b);
        rowPenalties.push(avail.length > 1 ? avail[1] - avail[0] : (avail[0] ?? 0));
      }

      const colPenalties = [];
      for (let c = 0; c < cols; c++) {
        if (!colActive[c]) {
          colPenalties.push(-1);
          continue;
        }
        const avail = [];
        for (let r = 0; r < rows; r++) {
          if (rowActive[r]) avail.push(workCost[r][c]);
        }
        avail.sort((a, b) => a - b);
        colPenalties.push(avail.length > 1 ? avail[1] - avail[0] : (avail[0] ?? 0));
      }

      let maxPenalty = -1;
      let isRow = true;
      let targetIdx = -1;

      for (let r = 0; r < rows; r++) {
        if (rowActive[r] && rowPenalties[r] > maxPenalty) {
          maxPenalty = rowPenalties[r];
          isRow = true;
          targetIdx = r;
        }
      }
      for (let c = 0; c < cols; c++) {
        if (colActive[c] && colPenalties[c] > maxPenalty) {
          maxPenalty = colPenalties[c];
          isRow = false;
          targetIdx = c;
        }
      }

      if (targetIdx === -1) break;

      let chosenR = -1;
      let chosenC = -1;
      let minW = Infinity;

      if (isRow) {
        chosenR = targetIdx;
        for (let c = 0; c < cols; c++) {
          if (colActive[c] && workCost[chosenR][c] < minW) {
            minW = workCost[chosenR][c];
            chosenC = c;
          }
        }
      } else {
        chosenC = targetIdx;
        for (let r = 0; r < rows; r++) {
          if (rowActive[r] && workCost[r][chosenC] < minW) {
            minW = workCost[r][chosenC];
            chosenR = r;
          }
        }
      }

      if (chosenR === -1 || chosenC === -1) break;

      const qty = Math.min(remSupply[chosenR], remDemand[chosenC]);
      allocations[chosenR][chosenC] = qty;
      isBasic[chosenR][chosenC] = true;
      remSupply[chosenR] -= qty;
      remDemand[chosenC] -= qty;

      steps.push({
        cell: [chosenR, chosenC],
        allocated: qty,
        unitCost: balancedCost[chosenR][chosenC],
        penalty: maxPenalty,
        desc: `${labelPrefix} selected cell (${chosenR + 1}, ${chosenC + 1}) with max penalty ${maxPenalty} [Unit ${isMax ? 'Profit' : 'Cost'} = ${balancedCost[chosenR][chosenC]}]. Allocated ${qty}.`,
      });

      if (remSupply[chosenR] === 0 && remDemand[chosenC] === 0) {
        rowActive[chosenR] = false;
        colActive[chosenC] = false;
      } else if (remSupply[chosenR] === 0) {
        rowActive[chosenR] = false;
      } else {
        colActive[chosenC] = false;
      }
    }
  };

  if (normMethod.includes('NORTH-WEST')) {
    let r = 0;
    let c = 0;
    while (r < rows && c < cols) {
      const qty = Math.min(remSupply[r], remDemand[c]);
      allocations[r][c] = qty;
      isBasic[r][c] = true;
      remSupply[r] -= qty;
      remDemand[c] -= qty;

      steps.push({
        cell: [r, c],
        allocated: qty,
        unitCost: balancedCost[r][c],
        desc: `Allocated ${qty} units to (Row ${r + 1}, Col ${c + 1}) [Unit ${isMax ? 'Profit' : 'Cost'} = ${balancedCost[r][c]}]`,
      });

      if (remSupply[r] === 0 && remDemand[c] === 0) {
        r++;
        c++;
      } else if (remSupply[r] === 0) {
        r++;
      } else {
        c++;
      }
    }
  } else if (normMethod.includes('MINIMUM ENTRY') || normMethod.includes('LEAST COST')) {
    const activeCells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        activeCells.push({ r, c, w: workCost[r][c] });
      }
    }
    activeCells.sort((a, b) => a.w - b.w);

    while (activeCells.length > 0) {
      const top = activeCells.shift();
      const { r, c } = top;
      if (remSupply[r] > 0 && remDemand[c] > 0) {
        const qty = Math.min(remSupply[r], remDemand[c]);
        allocations[r][c] = qty;
        isBasic[r][c] = true;
        remSupply[r] -= qty;
        remDemand[c] -= qty;

        steps.push({
          cell: [r, c],
          allocated: qty,
          unitCost: balancedCost[r][c],
          desc: `${isMax ? 'Maximum profit' : 'Minimum cost'} cell (${r + 1}, ${c + 1}): unit value ${balancedCost[r][c]}, allocated ${qty}.`,
        });
      }
    }
  } else if (normMethod.includes('STEPPING STONE') || normMethod.includes('MODI')) {
    // 1. Initial Basic Feasible Solution via VAM
    runVamInitialBfs('Initial BFS (VAM)');

    // 2. Stepping Stone Optimality Improvement Iterations
    ensureNonDegenerateBasis(isBasic, workCost, rows, cols);
    const MAX_SS_ITERS = 30;

    for (let iter = 1; iter <= MAX_SS_ITERS; iter++) {
      let bestEntering = null;
      let bestDelta = -1e-9;
      let bestLoop = null;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (isBasic[r][c]) continue;
          const loop = findClosedSteppingStoneLoop(r, c, isBasic, rows, cols);
          if (!loop) continue;

          let delta = 0;
          for (let k = 0; k < loop.length; k++) {
            const [lr, lc] = loop[k];
            delta += k % 2 === 0 ? workCost[lr][lc] : -workCost[lr][lc];
          }

          if (delta < bestDelta) {
            bestDelta = delta;
            bestEntering = [r, c];
            bestLoop = loop;
          }
        }
      }

      if (!bestEntering || !bestLoop) {
        steps.push({
          cell: [0, 0],
          allocated: 0,
          unitCost: 0,
          isImprovement: true,
          isOptimalCheck: true,
          desc: `Stepping Stone Optimality Check #${iter}: All closed-loop opportunity indices ≥ 0. Optimal transportation schedule confirmed.`,
        });
        break;
      }

      // Determine bottleneck theta along odd (-) cells in closed loop
      let theta = Infinity;
      let leavingIdx = -1;
      for (let k = 1; k < bestLoop.length; k += 2) {
        const [lr, lc] = bestLoop[k];
        if (allocations[lr][lc] < theta) {
          theta = allocations[lr][lc];
          leavingIdx = k;
        }
      }

      // Apply reallocation around closed loop
      for (let k = 0; k < bestLoop.length; k++) {
        const [lr, lc] = bestLoop[k];
        if (k % 2 === 0) {
          allocations[lr][lc] += theta;
        } else {
          allocations[lr][lc] -= theta;
        }
      }

      const [er, ec] = bestEntering;
      const [lvr, lvc] = bestLoop[leavingIdx];
      isBasic[er][ec] = true;
      isBasic[lvr][lvc] = false;
      ensureNonDegenerateBasis(isBasic, workCost, rows, cols);

      const loopNotation = bestLoop.map(([lr, lc], idx) => `${idx % 2 === 0 ? '+' : '-'}(${lr + 1},${lc + 1})`).join(' → ');
      steps.push({
        cell: [er, ec],
        allocated: theta,
        unitCost: balancedCost[er][ec],
        isImprovement: true,
        improvementIndex: Math.round(bestDelta * 100) / 100,
        loop: bestLoop,
        desc: `Stepping Stone Iteration ${iter}: Entering (${er + 1}, ${ec + 1}) with net opportunity index ${Math.round(bestDelta * 100) / 100}. Closed loop: ${loopNotation}. Shifted θ = ${theta} units.`,
      });
    }
  } else {
    // Vogel's Approximation Method (VAM)
    runVamInitialBfs('VAM');
  }

  let totalCost = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      totalCost += allocations[r][c] * balancedCost[r][c];
    }
  }

  return {
    method,
    isMax,
    balancedCost,
    balancedSupply,
    balancedDemand,
    dummyAdded,
    allocations,
    totalCost,
    steps,
  };
}

/* =========================================================================
   2. ASSIGNMENT PROBLEM (TRUE KUHN-MUNKRES / HUNGARIAN METHOD)
   ========================================================================= */

function maxZeroBipartiteMatching(matrix) {
  const size = matrix.length;
  const EPS = 1e-9;
  const matchCol = new Array(size).fill(-1); // matchCol[c] = r
  const matchRow = new Array(size).fill(-1); // matchRow[r] = c

  function tryAugment(r, visitedCols) {
    for (let c = 0; c < size; c++) {
      if (Math.abs(matrix[r][c]) <= EPS && !visitedCols[c]) {
        visitedCols[c] = true;
        if (matchCol[c] === -1 || tryAugment(matchCol[c], visitedCols)) {
          matchCol[c] = r;
          matchRow[r] = c;
          return true;
        }
      }
    }
    return false;
  }

  let count = 0;
  for (let r = 0; r < size; r++) {
    const visitedCols = new Array(size).fill(false);
    if (tryAugment(r, visitedCols)) count++;
  }

  // König's minimum line cover from maximum matching
  const markedRows = new Array(size).fill(false);
  const markedCols = new Array(size).fill(false);
  const queue = [];

  for (let r = 0; r < size; r++) {
    if (matchRow[r] === -1) {
      markedRows[r] = true;
      queue.push(r);
    }
  }

  while (queue.length > 0) {
    const r = queue.shift();
    for (let c = 0; c < size; c++) {
      if (Math.abs(matrix[r][c]) <= EPS && !markedCols[c]) {
        markedCols[c] = true;
        const matchedR = matchCol[c];
        if (matchedR !== -1 && !markedRows[matchedR]) {
          markedRows[matchedR] = true;
          queue.push(matchedR);
        }
      }
    }
  }

  const coveredRows = markedRows.map((marked) => !marked);
  const coveredCols = markedCols;
  const linesCount =
    coveredRows.filter(Boolean).length + coveredCols.filter(Boolean).length;

  return { count, matchRow, coveredRows, coveredCols, linesCount };
}

export function solveAssignment({ costMatrix, isMax = false }) {
  const originalRows = costMatrix.length;
  const originalCols = Math.max(...costMatrix.map((r) => r.length), 0);
  if (originalRows === 0 || originalCols === 0) {
    return { error: 'Assignment matrix cannot be empty.' };
  }

  const size = Math.max(originalRows, originalCols);
  let dummyAdded = null;
  if (originalRows < size) {
    dummyAdded = { type: 'WORKER', count: size - originalRows };
  } else if (originalCols < size) {
    dummyAdded = { type: 'TASK', count: size - originalCols };
  }

  const parsedOriginalMatrix = [];
  for (let r = 0; r < originalRows; r++) {
    const row = [];
    for (let c = 0; c < originalCols; c++) {
      const raw = costMatrix[r]?.[c];
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return { error: `Cost entry at row Y${r + 1}, column X${c + 1} cannot be blank.` };
      }
      const val = Number(raw);
      if (!Number.isFinite(val)) {
        return { error: `Cost entry at row Y${r + 1}, column X${c + 1} must be a valid finite number.` };
      }
      row.push(val);
    }
    parsedOriginalMatrix.push(row);
  }

  let matrix = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      if (r >= originalRows || c >= originalCols) return 0;
      return parsedOriginalMatrix[r][c];
    })
  );

  const steps = [];

  if (isMax) {
    let maxVal = -Infinity;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] > maxVal) maxVal = matrix[r][c];
      }
    }
    matrix = matrix.map((row) => row.map((v) => maxVal - v));
    steps.push({
      title: 'Conversion to Minimization',
      desc: `Subtracted each entry from the maximum matrix value (${maxVal}).`,
      matrix: matrix.map((r) => [...r]),
    });
  }

  // Row Reduction
  for (let r = 0; r < size; r++) {
    const minRow = Math.min(...matrix[r]);
    for (let c = 0; c < size; c++) {
      matrix[r][c] -= minRow;
    }
  }
  steps.push({
    title: 'Row Reduction',
    desc: 'Subtracted minimum entry of each row from all elements in that row.',
    matrix: matrix.map((r) => [...r]),
  });

  // Column Reduction
  for (let c = 0; c < size; c++) {
    let minCol = Infinity;
    for (let r = 0; r < size; r++) {
      if (matrix[r][c] < minCol) minCol = matrix[r][c];
    }
    for (let r = 0; r < size; r++) {
      matrix[r][c] -= minCol;
    }
  }
  steps.push({
    title: 'Column Reduction',
    desc: 'Subtracted minimum entry of each column from all elements in that column.',
    matrix: matrix.map((r) => [...r]),
  });

  // True Kuhn-Munkres Line-Covering & Uncovered-Min Matrix Adjustment Loop
  const MAX_KM_ITERS = size * size + 10;
  let matching = maxZeroBipartiteMatching(matrix);
  let adjustIter = 0;

  while (matching.count < size && adjustIter < MAX_KM_ITERS) {
    adjustIter++;
    let minUncovered = Infinity;
    for (let r = 0; r < size; r++) {
      if (matching.coveredRows[r]) continue;
      for (let c = 0; c < size; c++) {
        if (!matching.coveredCols[c] && matrix[r][c] < minUncovered) {
          minUncovered = matrix[r][c];
        }
      }
    }

    if (!Number.isFinite(minUncovered) || minUncovered <= 0) break;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!matching.coveredRows[r] && !matching.coveredCols[c]) {
          matrix[r][c] = Math.round((matrix[r][c] - minUncovered) * 1e6) / 1e6;
        } else if (matching.coveredRows[r] && matching.coveredCols[c]) {
          matrix[r][c] = Math.round((matrix[r][c] + minUncovered) * 1e6) / 1e6;
        }
      }
    }

    steps.push({
      title: `Line Cover & Matrix Adjustment (Iteration ${adjustIter})`,
      desc: `Minimum lines covering all zeros = ${matching.linesCount} < ${size}. Subtracted smallest uncovered entry (${minUncovered}) from uncovered cells and added it to line intersections.`,
      linesCount: matching.linesCount,
      minUncovered,
      matrix: matrix.map((r) => [...r]),
    });

    matching = maxZeroBipartiteMatching(matrix);
  }

  const assignedCols = matching.matchRow;
  const assignments = [];
  let totalCost = 0;

  for (let r = 0; r < size; r++) {
    const c = assignedCols[r];
    if (c === -1 || c === undefined) continue;
    const isDummyWorker = r >= originalRows;
    const isDummyTask = c >= originalCols;
    const origCost = isDummyWorker || isDummyTask ? 0 : parsedOriginalMatrix[r][c];
    totalCost += origCost;
    assignments.push({
      worker: isDummyWorker ? `Dummy W${r + 1}` : `Y${r + 1}`,
      task: isDummyTask ? `Dummy T${c + 1}` : `X${c + 1}`,
      rowIdx: r,
      colIdx: c,
      cost: origCost,
      isDummy: isDummyWorker || isDummyTask,
    });
  }

  steps.push({
    title: 'Optimal Zero Assignment',
    desc: `Minimum line cover reached full matrix rank (${size} lines = ${size}×${size}). Optimal 1-to-1 pairings extracted.`,
    matrix: matrix.map((r) => [...r]),
  });

  return {
    isMax,
    originalRows,
    originalCols,
    size,
    dummyAdded,
    assignments,
    totalCost,
    steps,
  };
}

/* =========================================================================
   3. SHORTEST ROUTE / PATH (DIJKSTRA)
   ========================================================================= */

export function solveShortestPath({ edges, startNode = null, targetNode = null }) {
  const graph = {};
  const edgeWeights = {}; // Tracks minimum edge weight for each directed pair "U->V"
  const allNodesSet = new Set();

  for (let idx = 0; idx < edges.length; idx++) {
    const { from, to, weight } = edges[idx];
    const u = String(from ?? '').trim().toUpperCase();
    const v = String(to ?? '').trim().toUpperCase();
    const rawW = String(weight ?? '').trim();
    if (!u && !v) continue;
    if (!u || !v) {
      return { error: `Edge row #${idx + 1} must specify both From and To nodes.` };
    }
    if (u === v) {
      return { error: `Self-loop detected on node "${u}" (row #${idx + 1}). Remove self-loops before solving.` };
    }
    if (rawW === '' || !Number.isFinite(Number(rawW))) {
      return { error: `Edge ${u} → ${v} (row #${idx + 1}) has an invalid numeric weight.` };
    }
    const w = Number(rawW);
    if (w < 0) {
      return { error: `Dijkstra's algorithm requires all edge weights to be non-negative (found ${w} on ${u} → ${v}).` };
    }

    allNodesSet.add(u);
    allNodesSet.add(v);

    const key = `${u}->${v}`;
    if (edgeWeights[key] === undefined || w < edgeWeights[key]) {
      edgeWeights[key] = w;
    }

    if (!graph[u]) graph[u] = [];
    graph[u].push({ to: v, weight: w });
  }

  const nodes = Array.from(allNodesSet).sort();
  if (nodes.length === 0) {
    return { error: 'No valid graph edges provided.' };
  }

  if (startNode && !allNodesSet.has(startNode.toUpperCase())) {
    return { error: `Starting node "${startNode.toUpperCase()}" does not exist in the defined edge table.` };
  }
  if (targetNode && !allNodesSet.has(targetNode.toUpperCase())) {
    return { error: `Target destination node "${targetNode.toUpperCase()}" does not exist in the defined edge table.` };
  }

  const source = startNode && allNodesSet.has(startNode.toUpperCase()) ? startNode.toUpperCase() : nodes[0];
  const target = targetNode && allNodesSet.has(targetNode.toUpperCase()) ? targetNode.toUpperCase() : nodes[nodes.length - 1];

  const distances = {};
  const previous = {};
  const unvisited = new Set(nodes);
  const steps = [];

  nodes.forEach((node) => {
    distances[node] = node === source ? 0 : Infinity;
    previous[node] = null;
  });

  steps.push({
    step: 0,
    currentNode: source,
    distances: { ...distances },
    desc: `Initialized source node ${source} distance to 0, all other nodes to ∞.`,
  });

  let stepNum = 1;
  while (unvisited.size > 0) {
    let curr = null;
    let minDist = Infinity;
    for (const node of unvisited) {
      if (distances[node] < minDist) {
        minDist = distances[node];
        curr = node;
      }
    }

    if (curr === null || minDist === Infinity) break;

    unvisited.delete(curr);

    const neighbors = graph[curr] || [];
    for (const edge of neighbors) {
      if (unvisited.has(edge.to)) {
        const alt = distances[curr] + edge.weight;
        if (alt < distances[edge.to]) {
          distances[edge.to] = alt;
          previous[edge.to] = curr;
          steps.push({
            step: stepNum++,
            currentNode: curr,
            relaxedNode: edge.to,
            newDistance: alt,
            distances: { ...distances },
            desc: `Relaxed edge ${curr} → ${edge.to} (Weight ${edge.weight}). New distance: ${alt}.`,
          });
        }
      }
    }
  }

  const path = [];
  let curr = target;
  while (curr !== null) {
    path.unshift(curr);
    curr = previous[curr];
  }

  const isReachable = Number.isFinite(distances[target]) && path[0] === source;

  return {
    source,
    target,
    allNodes: nodes,
    distances,
    edgeWeights,
    isReachable,
    path: isReachable ? path : [],
    totalDistance: isReachable ? distances[target] : null,
    steps,
  };
}

/* =========================================================================
   4. NETWORK FLOW (MAXIMUM FLOW / MINIMUM CUT — EDMONDS-KARP)
   ========================================================================= */

export function solveNetworkFlow({ edges, sourceNode = null, sinkNode = null }) {
  const allNodesSet = new Set();
  const parsedEdges = [];

  for (let idx = 0; idx < edges.length; idx++) {
    const { from, to, capacity: cap } = edges[idx];
    const u = String(from ?? '').trim().toUpperCase();
    const v = String(to ?? '').trim().toUpperCase();
    const rawCap = String(cap ?? '').trim();
    if (!u && !v) continue;
    if (!u || !v) {
      return { error: `Arc row #${idx + 1} must specify both From and To nodes.` };
    }
    if (u === v) {
      return { error: `Self-loop detected on node "${u}" (row #${idx + 1}). Remove self-loops before solving.` };
    }
    if (rawCap === '' || !Number.isFinite(Number(rawCap)) || Number(rawCap) < 0) {
      return { error: `Arc ${u} → ${v} (row #${idx + 1}) must have a finite non-negative capacity.` };
    }
    allNodesSet.add(u);
    allNodesSet.add(v);
    parsedEdges.push({ from: u, to: v, capacity: Number(rawCap) });
  }

  const nodes = Array.from(allNodesSet).sort();
  if (nodes.length < 2) {
    return { error: 'At least 2 distinct nodes are required for network flow.' };
  }

  if (sourceNode && !allNodesSet.has(sourceNode.toUpperCase())) {
    return { error: `Source node "${sourceNode.toUpperCase()}" does not exist in the arc table.` };
  }
  if (sinkNode && !allNodesSet.has(sinkNode.toUpperCase())) {
    return { error: `Sink node "${sinkNode.toUpperCase()}" does not exist in the arc table.` };
  }

  const source = sourceNode && allNodesSet.has(sourceNode.toUpperCase()) ? sourceNode.toUpperCase() : nodes[0];
  const sink = sinkNode && allNodesSet.has(sinkNode.toUpperCase()) ? sinkNode.toUpperCase() : nodes[nodes.length - 1];

  if (source === sink) {
    return { error: 'Source and Sink nodes must be distinct.' };
  }

  const capacity = {};
  const netFlow = {};
  nodes.forEach((u) => {
    capacity[u] = {};
    netFlow[u] = {};
    nodes.forEach((v) => {
      capacity[u][v] = 0;
      netFlow[u][v] = 0;
    });
  });

  parsedEdges.forEach(({ from, to, capacity: c }) => {
    capacity[from][to] += c;
  });

  const residual = {};
  nodes.forEach((u) => {
    residual[u] = { ...capacity[u] };
  });

  let maxFlow = 0;
  const augmentingPaths = [];

  function bfs() {
    const parent = {};
    const visited = new Set([source]);
    const queue = [source];

    while (queue.length > 0) {
      const u = queue.shift();
      if (u === sink) break;

      for (const v of nodes) {
        if (!visited.has(v) && residual[u][v] > 0) {
          visited.add(v);
          parent[v] = u;
          queue.push(v);
        }
      }
    }

    if (!visited.has(sink)) return null;

    const path = [];
    let curr = sink;
    let bottleneck = Infinity;

    while (curr !== source) {
      const prev = parent[curr];
      bottleneck = Math.min(bottleneck, residual[prev][curr]);
      const isReverse = capacity[prev][curr] === 0 || netFlow[curr][prev] > 0;
      path.unshift({ from: prev, to: curr, isReverse });
      curr = prev;
    }

    return { path, bottleneck };
  }

  const buildArcFlowSnapshot = () => {
    const snapshot = [];
    for (const u of nodes) {
      for (const v of nodes) {
        if (capacity[u][v] > 0) {
          const fl = netFlow[u][v];
          const cap = capacity[u][v];
          snapshot.push({
            from: u,
            to: v,
            capacity: cap,
            flow: fl,
            residual: cap - fl,
            utilization: cap > 0 ? Math.round((fl / cap) * 1000) / 10 : 0,
            isSaturated: fl >= cap && cap > 0,
          });
        }
      }
    }
    return snapshot;
  };

  let res;
  while ((res = bfs()) !== null) {
    const { path, bottleneck } = res;
    maxFlow += bottleneck;

    path.forEach(({ from, to }) => {
      residual[from][to] -= bottleneck;
      residual[to][from] += bottleneck;

      // Authoritative net flow update accounting for reverse residual cancellations
      if (netFlow[to][from] > 0) {
        const cancel = Math.min(netFlow[to][from], bottleneck);
        netFlow[to][from] -= cancel;
        netFlow[from][to] += bottleneck - cancel;
      } else {
        netFlow[from][to] += bottleneck;
      }
    });

    augmentingPaths.push({
      path: [source, ...path.map((p) => p.to)],
      arcs: path,
      bottleneck,
      cumulativeFlow: maxFlow,
      flowSnapshot: buildArcFlowSnapshot(),
      desc: `Augmenting Path: ${[source, ...path.map((p) => p.to)].join(' → ')} with bottleneck capacity ${bottleneck}.`,
    });
  }

  // Min-Cut: reachable nodes from source in final residual graph
  const minCutReachable = new Set([source]);
  const queue = [source];
  while (queue.length > 0) {
    const u = queue.shift();
    for (const v of nodes) {
      if (!minCutReachable.has(v) && residual[u][v] > 0) {
        minCutReachable.add(v);
        queue.push(v);
      }
    }
  }

  const minCutEdges = [];
  let cutCapacity = 0;
  for (const u of minCutReachable) {
    for (const v of nodes) {
      if (!minCutReachable.has(v) && capacity[u][v] > 0) {
        minCutEdges.push({ from: u, to: v, capacity: capacity[u][v] });
        cutCapacity += capacity[u][v];
      }
    }
  }

  const edgeFlows = buildArcFlowSnapshot();

  return {
    source,
    sink,
    nodes,
    maxFlow,
    cutCapacity,
    isDisconnected: maxFlow === 0,
    edgeFlows,
    augmentingPaths,
    minCutReachable: Array.from(minCutReachable),
    minCutEdges,
  };
}

/* =========================================================================
   5. PROJECT SCHEDULING (PERT / CPM — KAHN'S TOPOLOGICAL SORT)
   ========================================================================= */

export function solveScheduling({ tasks }) {
  const cleanTasks = [];
  const seenNames = new Set();

  for (let idx = 0; idx < tasks.length; idx++) {
    const t = tasks[idx];
    const name = String(t.task ?? '').trim().toUpperCase();
    if (!name) continue;

    if (seenNames.has(name)) {
      return { error: `Duplicate activity code "${name}" detected. Each activity must have a unique identifier.` };
    }
    seenNames.add(name);

    const rawA = String(t.optTime ?? '').trim();
    const rawM = String(t.likelyTime ?? '').trim();
    const rawB = String(t.pessTime ?? '').trim();

    if (rawA === '' || rawM === '' || rawB === '') {
      return { error: `Activity "${name}" must provide Optimistic (a), Most Likely (m), and Pessimistic (b) time estimates.` };
    }

    const a = Number(rawA);
    const m = Number(rawM);
    const b = Number(rawB);

    if (!Number.isFinite(a) || !Number.isFinite(m) || !Number.isFinite(b)) {
      return { error: `Activity "${name}" contains non-numeric time estimates.` };
    }
    if (a < 0 || m < 0 || b < 0) {
      return { error: `Activity "${name}" time estimates must be non-negative (≥ 0).` };
    }
    if (a > m || m > b) {
      return { error: `Activity "${name}" violates PERT ordering: Optimistic (${a}) ≤ Most Likely (${m}) ≤ Pessimistic (${b}) is required.` };
    }

    const duration = (a + 4 * m + b) / 6;
    const variance = Math.pow((b - a) / 6, 2);

    const preds = Array.from(
      new Set(
        String(t.predecessor || '')
          .split(/[,;\s]+/)
          .map((p) => p.trim().toUpperCase())
          .filter((p) => p && p !== '-' && p !== 'NONE')
      )
    );

    cleanTasks.push({
      task: name,
      predecessors: preds,
      optTime: a,
      likelyTime: m,
      pessTime: b,
      duration: Math.abs(duration) < 1e-12 ? 0 : duration,
      variance: Math.abs(variance) < 1e-12 ? 0 : variance,
    });
  }

  if (cleanTasks.length === 0) {
    return { error: 'No valid tasks provided.' };
  }

  const taskMap = {};
  cleanTasks.forEach((t) => {
    taskMap[t.task] = {
      ...t,
      es: 0,
      ef: 0,
      ls: 0,
      lf: 0,
      slack: 0,
      isCritical: false,
    };
  });

  // Validate predecessor references & build adjacency/in-degree for Kahn's Algorithm
  const successors = {};
  const inDegree = {};
  cleanTasks.forEach((t) => {
    successors[t.task] = [];
    inDegree[t.task] = 0;
  });

  for (const t of cleanTasks) {
    for (const p of t.predecessors) {
      if (!taskMap[p]) {
        return { error: `Activity "${t.task}" references unknown predecessor "${p}". All predecessors must be defined activities.` };
      }
      if (p === t.task) {
        return { error: `Activity "${t.task}" cannot list itself as its own predecessor.` };
      }
      successors[p].push(t.task);
      inDegree[t.task]++;
    }
  }

  // Kahn's Topological Sort (Deterministic cycle detection & zero-duration safe ordering)
  const kahnQueue = cleanTasks.filter((t) => inDegree[t.task] === 0).map((t) => t.task);
  const topoOrderNames = [];

  while (kahnQueue.length > 0) {
    const curr = kahnQueue.shift();
    topoOrderNames.push(curr);
    for (const succ of successors[curr]) {
      inDegree[succ]--;
      if (inDegree[succ] === 0) {
        kahnQueue.push(succ);
      }
    }
  }

  if (topoOrderNames.length < cleanTasks.length) {
    const cyclicNodes = cleanTasks
      .filter((t) => inDegree[t.task] > 0)
      .map((t) => t.task);
    return {
      error: `Circular precedence dependency (cycle) detected involving activities: ${cyclicNodes.join(', ')}.`,
    };
  }

  const topoForward = topoOrderNames.map((name) => taskMap[name]);

  // Forward Pass strictly in topological order
  topoForward.forEach((node) => {
    const maxPredEF =
      node.predecessors.length > 0
        ? Math.max(...node.predecessors.map((p) => taskMap[p].ef))
        : 0;
    node.es = Math.abs(maxPredEF) < 1e-12 ? 0 : maxPredEF;
    const rawEf = node.es + node.duration;
    node.ef = Math.abs(rawEf) < 1e-12 ? 0 : rawEf;
  });

  const projectDuration = Math.max(...topoForward.map((n) => n.ef));

  // Backward Pass strictly in reverse topological order
  const topoBackward = [...topoForward].reverse();
  topoBackward.forEach((node) => {
    const succs = successors[node.task] || [];
    const minSuccLS =
      succs.length > 0
        ? Math.min(...succs.map((s) => taskMap[s].ls))
        : projectDuration;
    node.lf = Math.abs(minSuccLS) < 1e-12 ? 0 : minSuccLS;
    const rawLs = node.lf - node.duration;
    node.ls = Math.abs(rawLs) < 1e-12 ? 0 : rawLs;
  });

  // Calculate slack & critical path in topological order
  const criticalPathTasks = [];
  let criticalVariance = 0;

  topoForward.forEach((node) => {
    const rawSlack = node.ls - node.es;
    node.slack = Math.abs(rawSlack) < 1e-9 ? 0 : rawSlack;
    if (node.slack === 0) {
      node.isCritical = true;
      criticalPathTasks.push(node.task);
      criticalVariance += node.variance;
    }
  });

  // Construct transparent step-by-step audit manifest
  const steps = [];

  topoForward.forEach((node) => {
    const predDetails =
      node.predecessors.length > 0
        ? `max(${node.predecessors.map((p) => `${p}.EF[${taskMap[p]?.ef}]`).join(', ')}) = ${node.es}`
        : '0 (No Predecessors / Project Start)';
    steps.push({
      stepNumber: steps.length + 1,
      phase: 'FORWARD',
      phaseLabel: 'FORWARD PASS',
      task: node.task,
      formula: 'ES = max(EF_pred), EF = ES + tₑ',
      description: `Forward Pass for Activity "${node.task}": ES = ${node.es}, EF = ${node.ef}`,
      details: `Predecessor calculation: ${predDetails}. Early Finish: ${node.es} + ${node.duration} = ${node.ef}`,
      es: node.es,
      ef: node.ef,
      ls: node.ls,
      lf: node.lf,
      duration: node.duration,
      slack: node.slack,
      isCritical: node.isCritical,
    });
  });

  steps.push({
    stepNumber: steps.length + 1,
    phase: 'DURATION',
    phaseLabel: 'PROJECT DURATION',
    task: 'MILESTONE',
    formula: 'T* = max(EF_all)',
    description: `Project Completion Horizon: T* = ${projectDuration} time units`,
    details: `Maximum Early Finish across all terminal activities defines the minimal project duration T* = ${projectDuration}.`,
    projectDuration,
  });

  topoBackward.forEach((node) => {
    const succs = successors[node.task] || [];
    const succDetails =
      succs.length > 0
        ? `min(${succs.map((s) => `${s}.LS[${taskMap[s]?.ls}]`).join(', ')}) = ${node.lf}`
        : `T* = ${projectDuration} (Terminal Activity / Project Finish)`;
    steps.push({
      stepNumber: steps.length + 1,
      phase: 'BACKWARD',
      phaseLabel: 'BACKWARD PASS',
      task: node.task,
      formula: 'LF = min(LS_succ), LS = LF - tₑ',
      description: `Backward Pass for Activity "${node.task}": LF = ${node.lf}, LS = ${node.ls}`,
      details: `Successor calculation: ${succDetails}. Late Start: ${node.lf} - ${node.duration} = ${node.ls}`,
      es: node.es,
      ef: node.ef,
      ls: node.ls,
      lf: node.lf,
      duration: node.duration,
      slack: node.slack,
      isCritical: node.isCritical,
    });
  });

  topoForward.forEach((node) => {
    steps.push({
      stepNumber: steps.length + 1,
      phase: 'SLACK',
      phaseLabel: 'FLOAT & CRITICALITY',
      task: node.task,
      formula: 'Total Float (TF) = LS - ES',
      description: `Float Evaluation for Activity "${node.task}": TF = ${node.slack} (${node.isCritical ? 'CRITICAL' : 'NON-CRITICAL'})`,
      details: `TF = ${node.ls} - ${node.es} = ${node.slack}. ${
        node.isCritical
          ? 'Zero float detected: Activity lies on the Critical Path (bottleneck).'
          : `Positive float detected: Activity can be delayed by up to ${node.slack} units without delaying project completion.`
      }`,
      es: node.es,
      ef: node.ef,
      ls: node.ls,
      lf: node.lf,
      duration: node.duration,
      slack: node.slack,
      isCritical: node.isCritical,
    });
  });

  return {
    tasks: cleanTasks.map((t) => taskMap[t.task]),
    topoOrder: topoOrderNames,
    projectDuration,
    criticalPath: criticalPathTasks,
    criticalVariance: Math.abs(criticalVariance) < 1e-12 ? 0 : criticalVariance,
    standardDeviation: Math.abs(criticalVariance) < 1e-12 ? 0 : Math.sqrt(criticalVariance),
    steps,
  };
}

/* =========================================================================
   6. CPM PROJECT CRASHING (TIME–COST TRADE-OFF)
   ========================================================================= */

export function solveProjectCrashing({
  tasks = [],
  targetDuration = null,
  indirectCostPerPeriod = 0,
}) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return { error: 'Please provide at least one project activity for CPM Crashing.' };
  }

  const indCost = Number(indirectCostPerPeriod || 0);
  if (!Number.isFinite(indCost) || indCost < 0) {
    return { error: 'Indirect cost per period must be a finite non-negative number.' };
  }

  const hasTarget = targetDuration !== null && targetDuration !== undefined && String(targetDuration).trim() !== '';
  const targetDur = hasTarget ? Number(targetDuration) : null;
  if (hasTarget && (!Number.isFinite(targetDur) || targetDur < 0)) {
    return { error: 'Target project duration must be a finite non-negative number.' };
  }

  const cleanTasks = [];
  const seen = new Set();

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const name = String(t.task || '').trim().toUpperCase();
    if (!name) return { error: `Activity row #${i + 1} is missing an activity ID.` };
    if (seen.has(name)) return { error: `Duplicate activity ID "${name}".` };
    seen.add(name);

    const rawFields = [t.normalTime, t.crashTime, t.normalCost, t.crashCost];
    if (rawFields.some((v) => String(v ?? '').trim() === '')) {
      return { error: `Activity "${name}" must have non-empty numeric normal/crash times and costs.` };
    }

    const nt = Number(t.normalTime);
    const ct = Number(t.crashTime);
    const nc = Number(t.normalCost);
    const cc = Number(t.crashCost);

    if (![nt, ct, nc, cc].every(Number.isFinite)) {
      return { error: `Activity "${name}" must have valid numeric normal/crash times and costs.` };
    }
    if (ct < 0 || nt < ct) {
      return { error: `Activity "${name}" must satisfy 0 ≤ Crash Time (${ct}) ≤ Normal Time (${nt}).` };
    }
    if (nc < 0 || cc < nc) {
      return { error: `Activity "${name}" must satisfy 0 ≤ Normal Cost (${nc}) ≤ Crash Cost (${cc}).` };
    }

    const preds = Array.from(
      new Set(
        String(t.predecessor || '')
          .split(/[,;\s]+/)
          .map((p) => p.trim().toUpperCase())
          .filter((p) => p && p !== '-' && p !== 'NONE')
      )
    );

    const maxCrash = Number((nt - ct).toFixed(6));
    const slope = maxCrash > 0 ? (cc - nc) / maxCrash : Infinity;

    cleanTasks.push({
      task: name,
      predecessors: preds,
      normalTime: nt,
      crashTime: ct,
      normalCost: nc,
      crashCost: cc,
      maxCrash,
      crashSlope: Number.isFinite(slope) ? Number(slope.toFixed(4)) : Infinity,
      remainingCrash: maxCrash,
      currentDuration: nt,
    });
  }

  const taskMap = {};
  const successors = {};
  const inDegree = {};
  cleanTasks.forEach((t) => {
    taskMap[t.task] = t;
    successors[t.task] = [];
    inDegree[t.task] = 0;
  });

  for (const t of cleanTasks) {
    for (const p of t.predecessors) {
      if (!taskMap[p]) return { error: `Activity "${t.task}" references unknown predecessor "${p}".` };
      if (p === t.task) return { error: `Activity "${t.task}" cannot be its own predecessor.` };
      successors[p].push(t.task);
      inDegree[t.task]++;
    }
  }

  const queue = cleanTasks.filter((t) => inDegree[t.task] === 0).map((t) => t.task);
  const topo = [];
  while (queue.length > 0) {
    const u = queue.shift();
    topo.push(u);
    for (const v of successors[u]) {
      inDegree[v]--;
      if (inDegree[v] === 0) queue.push(v);
    }
  }
  if (topo.length < cleanTasks.length) {
    return { error: 'Circular precedence dependency detected in project network.' };
  }

  const evalNetwork = () => {
    const es = {};
    const ef = {};
    const ls = {};
    const lf = {};
    for (const u of topo) {
      const t = taskMap[u];
      es[u] = t.predecessors.length > 0 ? Math.max(...t.predecessors.map((p) => ef[p])) : 0;
      ef[u] = Number((es[u] + t.currentDuration).toFixed(6));
    }
    const duration = Math.max(...topo.map((u) => ef[u]));
    for (let i = topo.length - 1; i >= 0; i--) {
      const u = topo[i];
      const succs = successors[u];
      lf[u] = succs.length > 0 ? Math.min(...succs.map((v) => ls[v])) : duration;
      ls[u] = Number((lf[u] - taskMap[u].currentDuration).toFixed(6));
    }

    const isCrit = {};
    topo.forEach((u) => {
      isCrit[u] = Math.abs(ls[u] - es[u]) < 1e-6;
    });

    // Enumerate all tight critical paths from start critical nodes to terminal critical nodes
    const critStarts = topo.filter((u) => isCrit[u] && Math.abs(es[u]) < 1e-6);
    const criticalPaths = [];
    const dfs = (u, path) => {
      const tightSuccs = successors[u].filter(
        (v) => isCrit[v] && Math.abs(ef[u] - es[v]) < 1e-6
      );
      if (tightSuccs.length === 0) {
        if (Math.abs(ef[u] - duration) < 1e-6) {
          criticalPaths.push([...path]);
        }
        return;
      }
      for (const v of tightSuccs) {
        dfs(v, [...path, v]);
      }
    };
    critStarts.forEach((s) => dfs(s, [s]));

    return { duration: Number(duration.toFixed(4)), criticalPaths, isCrit };
  };

  const initialNet = evalNetwork();
  const initialDuration = initialNet.duration;
  const initialDirectCost = Number(cleanTasks.reduce((acc, t) => acc + t.normalCost, 0).toFixed(2));
  let cumDirectCost = initialDirectCost;

  const round2 = (v) => Number(v.toFixed(2));
  const iterations = [
    {
      iteration: 0,
      crashedActivities: [],
      deltaTime: 0,
      incrementalDirectCost: 0,
      cumulativeDirectCost: initialDirectCost,
      indirectCost: round2(initialDuration * indCost),
      totalCost: round2(initialDirectCost + initialDuration * indCost),
      duration: initialDuration,
      criticalPaths: initialNet.criticalPaths.map((p) => p.join(' → ')),
      durationsSnapshot: Object.fromEntries(cleanTasks.map((t) => [t.task, t.currentDuration])),
    },
  ];

  let curNet = initialNet;
  let guard = 0;

  while (guard++ < 100) {
    if (targetDur !== null && curNet.duration <= targetDur + 1e-6) break;

    const paths = curNet.criticalPaths;
    // Collect crashable activities appearing on at least one critical path
    const crashableSet = new Set();
    paths.forEach((p) => {
      p.forEach((act) => {
        if (taskMap[act].remainingCrash > 1e-6 && Number.isFinite(taskMap[act].crashSlope)) {
          crashableSet.add(act);
        }
      });
    });

    const candidates = Array.from(crashableSet).sort(
      (a, b) => taskMap[a].crashSlope - taskMap[b].crashSlope
    );
    if (candidates.length === 0) break;

    // Every critical path must contain at least one crashable activity
    const everyPathCrashable = paths.every((p) => p.some((act) => crashableSet.has(act)));
    if (!everyPathCrashable) break;

    // Exact minimum-cost hitting set across all active critical paths
    let bestCost = Infinity;
    let bestSubset = null;

    const searchHittingSet = (pathIdx, chosen, costSoFar) => {
      if (costSoFar >= bestCost - 1e-9) return;
      if (pathIdx === paths.length) {
        bestCost = costSoFar;
        bestSubset = [...chosen];
        return;
      }
      const path = paths[pathIdx];
      if (path.some((act) => chosen.includes(act))) {
        searchHittingSet(pathIdx + 1, chosen, costSoFar);
        return;
      }
      const pathCrashables = path.filter((act) => crashableSet.has(act))
        .sort((a, b) => taskMap[a].crashSlope - taskMap[b].crashSlope);
      for (const act of pathCrashables) {
        searchHittingSet(
          pathIdx + 1,
          [...chosen, act],
          costSoFar + taskMap[act].crashSlope
        );
      }
    };

    searchHittingSet(0, [], 0);
    if (!bestSubset || bestSubset.length === 0) break;

    // Crash step size: 1 unit (or remaining gap to target / remainingCrash if smaller)
    const minRem = Math.min(...bestSubset.map((act) => taskMap[act].remainingCrash));
    let stepSize = Math.min(1, minRem);
    if (targetDur !== null) {
      const gap = curNet.duration - targetDur;
      if (gap > 0 && gap < stepSize) stepSize = Number(gap.toFixed(4));
    }
    if (stepSize <= 1e-6) break;

    // Apply stepSize and clamp to actual duration reduction if a non-critical parallel path becomes tight mid-unit
    const applyDelta = (delta) => {
      bestSubset.forEach((act) => {
        taskMap[act].currentDuration = Number((taskMap[act].currentDuration - delta).toFixed(4));
        taskMap[act].remainingCrash = Number((taskMap[act].remainingCrash - delta).toFixed(4));
      });
    };

    applyDelta(stepSize);
    let nextNet = evalNetwork();
    let actualDrop = Number((curNet.duration - nextNet.duration).toFixed(4));

    if (actualDrop <= 1e-6) {
      applyDelta(-stepSize);
      break;
    }
    if (actualDrop < stepSize - 1e-6) {
      applyDelta(-stepSize);
      stepSize = actualDrop;
      applyDelta(stepSize);
      nextNet = evalNetwork();
      actualDrop = Number((curNet.duration - nextNet.duration).toFixed(4));
    }

    const incCost = round2(bestCost * stepSize);
    cumDirectCost = round2(cumDirectCost + incCost);
    const indTotal = round2(nextNet.duration * indCost);

    iterations.push({
      iteration: iterations.length,
      crashedActivities: bestSubset.map((act) => ({
        task: act,
        amount: stepSize,
        slope: taskMap[act].crashSlope,
        newDuration: taskMap[act].currentDuration,
      })),
      deltaTime: actualDrop,
      incrementalDirectCost: incCost,
      cumulativeDirectCost: cumDirectCost,
      indirectCost: indTotal,
      totalCost: round2(cumDirectCost + indTotal),
      duration: nextNet.duration,
      criticalPaths: nextNet.criticalPaths.map((p) => p.join(' → ')),
      durationsSnapshot: Object.fromEntries(cleanTasks.map((t) => [t.task, t.currentDuration])),
    });

    curNet = nextNet;
    if (actualDrop <= 1e-6) break;
  }

  const finalRow = iterations[iterations.length - 1];
  const minTotalCostSchedule = iterations.reduce((best, cur) =>
    cur.totalCost < best.totalCost ? cur : best
  );

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Normal vs Crash Activity Schedule & Slopes',
      description: `INITIAL NORMAL DURATION: ${initialDuration} · NORMAL DIRECT COST: ${initialDirectCost}`,
      tasks: cleanTasks.map((t) => ({
        task: t.task,
        predecessors: t.predecessors,
        normalTime: t.normalTime,
        crashTime: t.crashTime,
        normalCost: t.normalCost,
        crashCost: t.crashCost,
        maxCrash: t.maxCrash,
        crashSlope: t.crashSlope,
      })),
      indirectCostPerPeriod: indCost,
      targetDuration: targetDur,
    },
    ...iterations.slice(1).map((it) => ({
      stepIndex: it.iteration + 1,
      type: 'CRASH_ITERATION',
      title: `Crash Step ${it.iteration}: Compress [${it.crashedActivities.map((c) => c.task).join(', ')}]`,
      description: `DURATION REDUCED TO ${it.duration} · CUMULATIVE DIRECT COST = ${it.cumulativeDirectCost} · TOTAL COST = ${it.totalCost}`,
      ...it,
    })),
    {
      stepIndex: iterations.length + 1,
      type: 'FINAL_ANSWER',
      title: 'Final Time–Cost Crashing Trade-Off Summary',
      description: `COMPRESSED FROM ${initialDuration} TO ${finalRow.duration}`,
      initialDuration,
      finalDuration: finalRow.duration,
      initialDirectCost,
      finalDirectCost: finalRow.cumulativeDirectCost,
      finalTotalCost: finalRow.totalCost,
      targetDuration: targetDur,
      targetReached: targetDur === null ? true : finalRow.duration <= targetDur + 1e-6,
      minTotalCostSchedule,
      iterations,
      finalActivities: cleanTasks.map((t) => ({
        task: t.task,
        normalTime: t.normalTime,
        finalTime: t.currentDuration,
        crashedBy: Number((t.normalTime - t.currentDuration).toFixed(4)),
        addedDirectCost: round2((t.normalTime - t.currentDuration) * (Number.isFinite(t.crashSlope) ? t.crashSlope : 0)),
      })),
    },
  ];

  return {
    method: 'CPM CRASHING',
    tasks: cleanTasks,
    initialDuration,
    finalDuration: finalRow.duration,
    initialDirectCost,
    finalDirectCost: finalRow.cumulativeDirectCost,
    finalTotalCost: finalRow.totalCost,
    indirectCostPerPeriod: indCost,
    targetDuration: targetDur,
    targetReached: targetDur === null ? true : finalRow.duration <= targetDur + 1e-6,
    minTotalCostSchedule,
    iterations,
    steps,
  };
}
