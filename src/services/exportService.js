/**
 * exportService.js
 * Industrial Engineering Management & Operations Research Export Engine.
 * Generates formatted JSON and CSV exports across ALL 8 solvers:
 * LP, IP, SA, TP, AS, SR, NF, and PS.
 */

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function encodeCSV(rows) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        })
        .join(',')
    )
    .join('\r\n');
}

function downloadCSV(rows, defaultPrefix) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${defaultPrefix}_${timestamp}.csv`;
  const headerRows = [
    ['SYSTEM', 'Operations Daily — Optimization Management System'],
    ['EXPORTED AT', new Date().toISOString()],
    [],
  ];
  downloadBlob(encodeCSV([...headerRows, ...rows]), filename, 'text/csv;charset=utf-8;');
}

/**
 * Exports complete model formulation and solution as structured JSON
 */
export function exportModelToJSON(modelData, defaultPrefix = 'operations_model') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${defaultPrefix}_${timestamp}.json`;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    system: 'Operations Daily — Optimization Management System',
    ...modelData,
  };
  const jsonString = JSON.stringify(exportPayload, null, 2);
  downloadBlob(jsonString, filename, 'application/json');
}

/**
 * Exports LP / IP simplex tableaus and optimal vector as structured CSV
 */
export function exportTableauToCSV(steps, optimalVector = null, defaultPrefix = 'simplex_tableau') {
  const lines = [];

  if (Array.isArray(steps)) {
    steps.forEach((step, idx) => {
      const stepTitle = step.title || `Iteration ${step.iterationIndex ?? idx}`;
      lines.push([`STEP ${idx + 1}: ${stepTitle.toUpperCase()}`]);
      if (step.description) {
        lines.push([`Description: ${step.description}`]);
      }

      if (step.colHeaders && step.tableau && step.tableau.length > 0) {
        const headers = ['Row', 'BV', ...step.colHeaders];
        if (step.ratios) headers.push('Ratio');
        lines.push(headers);

        step.tableau.forEach((row, rIdx) => {
          const bv = step.basicVars?.[rIdx] || `R${rIdx + 1}`;
          const rowLabel = `R${rIdx + 1}`;
          const rowData = [rowLabel, bv, ...row];
          if (step.ratios && step.ratios[rIdx]) {
            rowData.push(step.ratios[rIdx].value || '—');
          }
          lines.push(rowData);
        });
      }

      if (step.rowOperations && step.rowOperations.length > 0) {
        lines.push(['Elementary Row Operations:']);
        step.rowOperations.forEach((op) => {
          const eq = typeof op === 'string' ? op : (op.equation || op.description || '');
          const label = typeof op === 'string' ? eq : `Row ${op.rowIndex}: ${eq}`;
          lines.push([label]);
        });
      }

      lines.push([]);
    });
  }

  if (optimalVector && Array.isArray(optimalVector.names) && Array.isArray(optimalVector.values)) {
    lines.push(['OPTIMAL SOLUTION VECTOR']);
    lines.push(optimalVector.names);
    lines.push(optimalVector.values);
  }

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Sensitivity Analysis summary tables (Objective & Constraint Ranges) as CSV
 */
export function exportSensitivityToCSV(results, defaultPrefix = 'sensitivity_analysis') {
  const lines = [];
  lines.push(['OPTIMAL OBJECTIVE (Z*)', results?.optimalZ ?? '']);
  lines.push([]);

  lines.push(['DECISION VARIABLE SENSITIVITY (RANGE OF OPTIMALITY)']);
  lines.push(['Variable', 'Status', 'Objective Coeff', 'Reduced Cost', 'Allowable Decrease', 'Allowable Increase', 'Optimality Range']);
  (results?.varRows || []).forEach((r) => {
    lines.push([r.variable, r.stat, r.dv, r.rc, r.aDec, r.aInc, r.rng]);
  });
  lines.push([]);

  lines.push(['CONSTRAINT SENSITIVITY (SHADOW PRICES & RANGE OF FEASIBILITY)']);
  lines.push(['Constraint', 'Relation', 'Auxiliary', 'Current RHS', 'Shadow Price', 'Allowable Decrease', 'Allowable Increase', 'Feasibility Range']);
  (results?.conRows || []).forEach((r) => {
    lines.push([r.con, r.relation, r.slackVariable, r.rhs, r.sp, r.aDec, r.aInc, r.rng]);
  });

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Transportation allocation matrix and active shipping manifest as CSV
 */
export function exportTransportationToCSV(results, sourceLabels = [], destLabels = [], defaultPrefix = 'transportation_solution') {
  const lines = [];
  lines.push(['METHOD', results?.method || '']);
  lines.push(['OBJECTIVE', results?.isMax ? 'MAXIMIZE' : 'MINIMIZE']);
  lines.push(['TOTAL OBJECTIVE VALUE (Z*)', results?.totalCost ?? '']);
  lines.push([]);

  const rows = results?.balancedSupply?.length || 0;
  const cols = results?.balancedDemand?.length || 0;
  const sLabels = Array.from({ length: rows }, (_, i) => sourceLabels[i] || (results?.dummyAdded?.type === 'SOURCE' && i === rows - 1 ? 'Dummy Source' : `O${i + 1}`));
  const dLabels = Array.from({ length: cols }, (_, j) => destLabels[j] || (results?.dummyAdded?.type === 'DESTINATION' && j === cols - 1 ? 'Dummy Dest' : `D${j + 1}`));

  lines.push(['ALLOCATION MATRIX']);
  lines.push(['Origin / Dest', ...dLabels, 'Supply']);
  for (let r = 0; r < rows; r++) {
    lines.push([sLabels[r], ...(results?.allocations?.[r] || []), results?.balancedSupply?.[r] ?? 0]);
  }
  lines.push(['Demand', ...(results?.balancedDemand || []), '']);
  lines.push([]);

  lines.push(['ACTIVE SHIPPING MANIFEST']);
  lines.push(['Origin', 'Destination', 'Allocated Units', 'Unit Cost/Profit', 'Line Total']);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const qty = results?.allocations?.[r]?.[c] || 0;
      if (qty > 0) {
        const unit = results?.balancedCost?.[r]?.[c] ?? 0;
        lines.push([sLabels[r], dLabels[c], qty, unit, qty * unit]);
      }
    }
  }

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Assignment optimal pairings and cost matrix as CSV
 */
export function exportAssignmentToCSV(results, workerLabels = [], taskLabels = [], defaultPrefix = 'assignment_solution') {
  const lines = [];
  lines.push(['OBJECTIVE', results?.isMax ? 'MAXIMIZE' : 'MINIMIZE']);
  lines.push(['TOTAL OPTIMAL VALUE (Z*)', results?.totalCost ?? '']);
  lines.push([]);

  lines.push(['OPTIMAL WORKER-TASK ASSIGNMENTS']);
  lines.push(['Worker', 'Task', 'Cost / Score', 'Type']);
  (results?.assignments || []).forEach((a) => {
    const wName = workerLabels[a.rowIdx] || a.worker;
    const tName = taskLabels[a.colIdx] || a.task;
    lines.push([wName, tName, a.cost, a.isDummy ? 'Dummy' : 'Active']);
  });

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Shortest Route optimal path and node distance vector as CSV
 */
export function exportShortestRouteToCSV(results, defaultPrefix = 'shortest_route_solution') {
  const lines = [];
  lines.push(['SOURCE NODE', results?.source ?? '']);
  lines.push(['TARGET NODE', results?.target ?? '']);
  lines.push(['REACHABLE', results?.isReachable ? 'YES' : 'NO']);
  lines.push(['OPTIMAL PATH', results?.isReachable ? (results?.path || []).join(' -> ') : 'UNREACHABLE']);
  lines.push(['TOTAL DISTANCE (D*)', results?.isReachable ? results?.totalDistance : 'INF']);
  lines.push([]);

  lines.push(['MINIMUM DISTANCE VECTOR']);
  lines.push(['Node', 'Shortest Distance From Source']);
  (results?.allNodes || []).forEach((node) => {
    const d = results?.distances?.[node];
    lines.push([node, Number.isFinite(d) ? d : 'INF']);
  });

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Network Flow arc utilization and min-cut saturation as CSV
 */
export function exportNetworkFlowToCSV(results, defaultPrefix = 'network_flow_solution') {
  const lines = [];
  lines.push(['SOURCE', results?.source ?? '']);
  lines.push(['SINK', results?.sink ?? '']);
  lines.push(['MAXIMUM FLOW (F*)', results?.maxFlow ?? 0]);
  lines.push(['MINIMUM CUT CAPACITY', results?.cutCapacity ?? 0]);
  lines.push([]);

  lines.push(['ARC FLOW UTILIZATION']);
  lines.push(['From', 'To', 'Flow', 'Capacity', 'Residual', 'Utilization %', 'Status']);
  (results?.edgeFlows || []).forEach((e) => {
    lines.push([e.from, e.to, e.flow, e.capacity, e.residual, `${e.utilization}%`, e.isSaturated ? 'SATURATED' : 'OPEN']);
  });
  lines.push([]);

  lines.push(['MINIMUM CUT EDGES']);
  lines.push(['From', 'To', 'Capacity']);
  (results?.minCutEdges || []).forEach((e) => {
    lines.push([e.from, e.to, e.capacity]);
  });

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports Project Scheduling (PERT / CPM) schedule and critical path metrics as CSV
 */
export function exportSchedulingToCSV(results, defaultPrefix = 'project_schedule_pert_cpm') {
  const lines = [];
  lines.push(['PROJECT DURATION (T*)', results?.projectDuration ?? 0]);
  lines.push(['CRITICAL PATH', (results?.criticalPath || []).join(' -> ')]);
  lines.push(['CRITICAL VARIANCE (σ²)', results?.criticalVariance ?? 0]);
  lines.push(['STANDARD DEVIATION (σ)', results?.standardDeviation ?? 0]);
  lines.push([]);

  lines.push(['PERT / CPM ACTIVITY SCHEDULE']);
  lines.push(['Activity', 'Predecessors', 'a (Opt)', 'm (Likely)', 'b (Pess)', 'Expected te', 'Variance', 'ES', 'EF', 'LS', 'LF', 'Slack (TF)', 'Critical']);
  (results?.tasks || []).forEach((t) => {
    lines.push([
      t.task,
      t.predecessors?.length ? t.predecessors.join(' ') : 'NONE',
      t.optTime,
      t.likelyTime,
      t.pessTime,
      t.duration,
      t.variance,
      t.es,
      t.ef,
      t.ls,
      t.lf,
      t.slack,
      t.isCritical ? 'YES' : 'NO',
    ]);
  });

  downloadCSV(lines, defaultPrefix);
}

/**
 * Exports historical solve logs as JSON
 */
export function exportHistoryToJSON(historyRecords, defaultPrefix = 'solve_history') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${defaultPrefix}_${timestamp}.json`;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    recordCount: historyRecords?.length || 0,
    records: historyRecords || [],
  };
  const jsonString = JSON.stringify(exportPayload, null, 2);
  downloadBlob(jsonString, filename, 'application/json');
}
