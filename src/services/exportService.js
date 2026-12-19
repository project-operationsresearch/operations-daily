/**
 * exportService.js
 * Industrial Engineering Management & Operations Research Export Engine.
 * Generates formatted JSON and CSV exports across OR I, OR II, and OM solvers.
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

const SAFE_NUMERIC_CSV_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;

function encodeCSV(rows) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let str = String(cell ?? '');
          if (/^[=+\-@\t\r]/.test(str) && !SAFE_NUMERIC_CSV_RE.test(str)) {
            str = `'${str}`;
          }
          return str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')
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

export function exportModelToJSON(modelData, defaultPrefix = 'operations_model') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${defaultPrefix}_${timestamp}.json`;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    system: 'Operations Daily — Optimization Management System',
    ...modelData,
  };
  downloadBlob(JSON.stringify(exportPayload, null, 2), filename, 'application/json');
}

/* ── OR I CSV Exporters ── */

export function exportTableauToCSV(steps, optimalVector = null, defaultPrefix = 'simplex_tableau') {
  const lines = [];
  if (Array.isArray(steps)) {
    steps.forEach((step, idx) => {
      const stepTitle = step.title || `Iteration ${step.iterationIndex ?? idx}`;
      lines.push([`STEP ${idx + 1}: ${stepTitle.toUpperCase()}`]);
      if (step.description) lines.push([`Description: ${step.description}`]);
      if (step.colHeaders && step.tableau && step.tableau.length > 0) {
        const headers = ['Row', 'BV', ...step.colHeaders];
        if (step.ratios) headers.push('Ratio');
        lines.push(headers);
        step.tableau.forEach((row, rIdx) => {
          const bv = step.basicVars?.[rIdx] || `R${rIdx + 1}`;
          const rowData = [`R${rIdx + 1}`, bv, ...row];
          if (step.ratios && step.ratios[rIdx]) rowData.push(step.ratios[rIdx].value || '—');
          lines.push(rowData);
        });
      }
      if (step.rowOperations && step.rowOperations.length > 0) {
        lines.push(['Elementary Row Operations:']);
        step.rowOperations.forEach((op) => {
          const eq = typeof op === 'string' ? op : (op.equation || op.description || '');
          lines.push([typeof op === 'string' ? eq : `Row ${op.rowIndex}: ${eq}`]);
        });
      }
      lines.push([]);
    });
  }
  if (optimalVector && Array.isArray(optimalVector.names) && Array.isArray(optimalVector.values)) {
    lines.push(['OPTIMAL SOLUTION VECTOR'], optimalVector.names, optimalVector.values);
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportSensitivityToCSV(results, defaultPrefix = 'sensitivity_analysis') {
  const lines = [
    ['OPTIMAL OBJECTIVE (Z*)', results?.optimalZ ?? ''],
    [],
    ['DECISION VARIABLE SENSITIVITY (RANGE OF OPTIMALITY)'],
    ['Variable', 'Status', 'Objective Coeff', 'Reduced Cost', 'Allowable Decrease', 'Allowable Increase', 'Optimality Range'],
  ];
  (results?.varRows || []).forEach((r) => lines.push([r.variable, r.stat, r.dv, r.rc, r.aDec, r.aInc, r.rng]));
  lines.push([], ['CONSTRAINT SENSITIVITY (SHADOW PRICES & RANGE OF FEASIBILITY)'], ['Constraint', 'Relation', 'Auxiliary', 'Current RHS', 'Shadow Price', 'Allowable Decrease', 'Allowable Increase', 'Feasibility Range']);
  (results?.conRows || []).forEach((r) => lines.push([r.con, r.relation, r.slackVariable, r.rhs, r.sp, r.aDec, r.aInc, r.rng]));
  downloadCSV(lines, defaultPrefix);
}

export function exportTransportationToCSV(results, sourceLabels = [], destLabels = [], defaultPrefix = 'transportation_solution') {
  const lines = [
    ['METHOD', results?.method || ''],
    ['OBJECTIVE', results?.isMax ? 'MAXIMIZE' : 'MINIMIZE'],
    ['TOTAL OBJECTIVE VALUE (Z*)', results?.totalCost ?? ''],
    [],
  ];
  const rows = results?.balancedSupply?.length || 0;
  const cols = results?.balancedDemand?.length || 0;
  const sLabels = Array.from({ length: rows }, (_, i) => sourceLabels[i] || (results?.dummyAdded?.type === 'SOURCE' && i === rows - 1 ? 'Dummy Source' : `O${i + 1}`));
  const dLabels = Array.from({ length: cols }, (_, j) => destLabels[j] || (results?.dummyAdded?.type === 'DESTINATION' && j === cols - 1 ? 'Dummy Dest' : `D${j + 1}`));
  lines.push(['ALLOCATION MATRIX'], ['Origin / Dest', ...dLabels, 'Supply']);
  for (let r = 0; r < rows; r++) lines.push([sLabels[r], ...(results?.allocations?.[r] || []), results?.balancedSupply?.[r] ?? 0]);
  lines.push(['Demand', ...(results?.balancedDemand || []), ''], [], ['ACTIVE SHIPPING MANIFEST'], ['Origin', 'Destination', 'Allocated Units', 'Unit Cost/Profit', 'Line Total']);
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

export function exportAssignmentToCSV(results, workerLabels = [], taskLabels = [], defaultPrefix = 'assignment_solution') {
  const lines = [
    ['OBJECTIVE', results?.isMax ? 'MAXIMIZE' : 'MINIMIZE'],
    ['TOTAL OPTIMAL VALUE (Z*)', results?.totalCost ?? ''],
    [],
    ['OPTIMAL WORKER-TASK ASSIGNMENTS'],
    ['Worker', 'Task', 'Cost / Score', 'Type'],
  ];
  (results?.assignments || []).forEach((a) => lines.push([workerLabels[a.rowIdx] || a.worker, taskLabels[a.colIdx] || a.task, a.cost, a.isDummy ? 'Dummy' : 'Active']));
  downloadCSV(lines, defaultPrefix);
}

export function exportShortestRouteToCSV(results, defaultPrefix = 'shortest_route_solution') {
  const lines = [
    ['SOURCE NODE', results?.source ?? ''],
    ['TARGET NODE', results?.target ?? ''],
    ['REACHABLE', results?.isReachable ? 'YES' : 'NO'],
    ['OPTIMAL PATH', results?.isReachable ? (results?.path || []).join(' -> ') : 'UNREACHABLE'],
    ['TOTAL DISTANCE (D*)', results?.isReachable ? results?.totalDistance : 'INF'],
    [],
    ['MINIMUM DISTANCE VECTOR'],
    ['Node', 'Shortest Distance From Source'],
  ];
  (results?.allNodes || []).forEach((node) => {
    const d = results?.distances?.[node];
    lines.push([node, Number.isFinite(d) ? d : 'INF']);
  });
  downloadCSV(lines, defaultPrefix);
}

export function exportNetworkFlowToCSV(results, defaultPrefix = 'network_flow_solution') {
  const lines = [
    ['SOURCE', results?.source ?? ''],
    ['SINK', results?.sink ?? ''],
    ['MAXIMUM FLOW (F*)', results?.maxFlow ?? 0],
    ['MINIMUM CUT CAPACITY', results?.cutCapacity ?? 0],
    [],
    ['ARC FLOW UTILIZATION'],
    ['From', 'To', 'Flow', 'Capacity', 'Residual', 'Utilization %', 'Status'],
  ];
  (results?.edgeFlows || []).forEach((e) => lines.push([e.from, e.to, e.flow, e.capacity, e.residual, `${e.utilization}%`, e.isSaturated ? 'SATURATED' : 'OPEN']));
  lines.push([], ['MINIMUM CUT EDGES'], ['From', 'To', 'Capacity']);
  (results?.minCutEdges || []).forEach((e) => lines.push([e.from, e.to, e.capacity]));
  downloadCSV(lines, defaultPrefix);
}

export function exportSchedulingToCSV(results, defaultPrefix = 'project_schedule_pert_cpm') {
  const lines = [
    ['PROJECT DURATION (T*)', results?.projectDuration ?? 0],
    ['CRITICAL PATH', (results?.criticalPath || []).join(' -> ')],
    ['CRITICAL VARIANCE (σ²)', results?.criticalVariance ?? 0],
    ['STANDARD DEVIATION (σ)', results?.standardDeviation ?? 0],
    [],
    ['PERT / CPM ACTIVITY SCHEDULE'],
    ['Activity', 'Predecessors', 'a (Opt)', 'm (Likely)', 'b (Pess)', 'Expected te', 'Variance', 'ES', 'EF', 'LS', 'LF', 'Slack (TF)', 'Critical'],
  ];
  (results?.tasks || []).forEach((t) => {
    lines.push([t.task, t.predecessors?.length ? t.predecessors.join(' ') : 'NONE', t.optTime, t.likelyTime, t.pessTime, t.duration, t.variance, t.es, t.ef, t.ls, t.lf, t.slack, t.isCritical ? 'YES' : 'NO']);
  });
  downloadCSV(lines, defaultPrefix);
}

export function exportCrashingToCSV(results, defaultPrefix = 'cpm_project_crashing') {
  const lines = [
    ['METHOD', 'CPM PROJECT CRASHING (TIME-COST TRADE-OFF)'],
    ['NORMAL DURATION', results?.initialDuration ?? ''],
    ['CRASHED DURATION', results?.finalDuration ?? ''],
    ['NORMAL DIRECT COST', results?.initialDirectCost ?? ''],
    ['FINAL DIRECT COST', results?.finalDirectCost ?? ''],
    ['INDIRECT COST / PERIOD', results?.indirectCostPerPeriod ?? 0],
    ['OPTIMAL MIN TOTAL COST SCHEDULE', `Duration ${results?.minTotalCostSchedule?.duration ?? ''} (${results?.minTotalCostSchedule?.totalCost ?? ''})`],
    [],
    ['CRASHING ITERATIONS'],
    ['Step', 'Crashed Activity(s)', 'Duration', 'Incremental Cost', 'Direct Cost', 'Indirect Cost', 'Total Cost', 'Critical Paths'],
  ];
  (results?.iterations || []).forEach((it) => {
    lines.push([
      it.iteration,
      it.crashedActivities?.length ? it.crashedActivities.map((c) => `${c.task}(-${c.amount})`).join(', ') : 'NORMAL',
      it.duration,
      it.incrementalDirectCost,
      it.cumulativeDirectCost,
      it.indirectCost,
      it.totalCost,
      (it.criticalPaths || []).join(' | '),
    ]);
  });
  downloadCSV(lines, defaultPrefix);
}

export function exportHistoryToJSON(historyRecords, defaultPrefix = 'solve_history') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${defaultPrefix}_${timestamp}.json`;
  downloadBlob(JSON.stringify({ exportedAt: new Date().toISOString(), recordCount: historyRecords?.length || 0, records: historyRecords || [] }, null, 2), filename, 'application/json');
}

/* ── OR II CSV Exporters ── */

export function exportDPToCSV(results, defaultPrefix = 'dynamic_programming') {
  const lines = [
    ['METHOD', results?.method || ''],
    ['RECURSION', results?.direction || 'BACKWARD'],
    ['OPTIMAL VALUE', results?.optimalValue ?? ''],
    [],
  ];
  if (results?.optimalPaths) {
    lines.push(['OPTIMAL PATHS']);
    results.optimalPaths.forEach((p, idx) => lines.push([`Path ${idx + 1}`, p.join(' -> ')]));
  } else if (results?.selectedItems) {
    lines.push(['SELECTED ITEMS', 'Qty', 'Unit Weight', 'Unit Value', 'Subtotal Value']);
    results.selectedItems.forEach((it) => lines.push([it.name, it.quantity, it.weight, it.value, it.subtotalValue]));
  } else if (results?.allocations) {
    lines.push(['STAGE ALLOCATIONS', 'Units', 'Payoff']);
    results.allocations.forEach((a) => lines.push([a.stage, a.units, a.payoff]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportQueueingToCSV(results, defaultPrefix = 'queueing_analysis') {
  const lines = [
    ['MODEL', results?.model || ''],
    ['APPROXIMATION', results?.isApproximation ? 'YES (KINGMAN / ALLEN-CUNNEEN)' : 'NO (EXACT)'],
    ['ARRIVAL RATE (λ)', results?.lambda ?? ''],
    ['SERVICE RATE (μ)', results?.mu ?? ''],
    ['SERVERS (s/c)', results?.servers ?? ''],
    ['UTILIZATION (ρ)', results?.rho ?? ''],
    ['P0', results?.P0 === null || results?.P0 === undefined ? 'N/A' : results.P0],
    ['Ls', results?.Ls ?? ''],
    ['Lq', results?.Lq ?? ''],
    ['Ws', results?.Ws ?? ''],
    ['Wq', results?.Wq ?? ''],
  ];
  if (results?.sigma !== null && results?.sigma !== undefined) {
    lines.push(['SERVICE STD DEV (σ)', results.sigma]);
    lines.push(['SERVICE VARIANCE (σ²)', results.variance ?? '']);
  }
  if (results?.erlangK !== null && results?.erlangK !== undefined) {
    lines.push(['ERLANG SHAPE (k)', results.erlangK]);
  }
  if (results?.cvArrival !== null && results?.cvArrival !== undefined) {
    lines.push(['ARRIVAL CV (Ca)', results.cvArrival]);
    lines.push(['SERVICE CV (Cs)', results.cvService ?? '']);
  }
  if (results?.baseMMc) {
    lines.push(['BASE M/M/c Wq', results.baseMMc.Wq]);
  }
  if (results?.hasCost) lines.push(['TOTAL EXPECTED COST', results.totalCost]);
  if (results?.stateProbs && results.stateProbs.length > 0) {
    lines.push([], ['STATE PROBABILITIES'], ['n', 'P(n)']);
    results.stateProbs.forEach((p) => lines.push([p.n, p.pn]));
  } else if (results?.stateProbsNote) {
    lines.push([], ['STATE PROBABILITIES NOTE', results.stateProbsNote]);
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportMarkovToCSV(results, defaultPrefix = 'markov_chain') {
  const lines = [['METHOD', results?.method || ''], ['STATES', ...(results?.labels || [])], []];
  if (results?.finalMatrix) {
    lines.push([`TRANSITION MATRIX P^${results.nSteps}`]);
    results.finalMatrix.forEach((row, i) => lines.push([results.labels[i], ...row]));
  }
  if (results?.steadyState) lines.push(['STEADY STATE VECTOR π*'], results.labels, results.steadyState);
  if (results?.B) {
    lines.push(['ABSORPTION PROBABILITIES B = N*R'], ['Transient \\ Absorbing', ...(results.absLabels || [])]);
    results.B.forEach((row, i) => lines.push([results.transLabels[i], ...row]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportInventoryToCSV(results, defaultPrefix = 'inventory_control') {
  const lines = [['METHOD', results?.method || '']];
  Object.entries(results || {}).forEach(([k, v]) => {
    if (k !== 'steps' && k !== 'evaluations' && !Array.isArray(v) && typeof v !== 'object') lines.push([k, v]);
  });
  if (Array.isArray(results?.evaluations)) {
    lines.push([], ['DISCOUNT TIERS'], ['Tier', 'Min Qty', 'Max Qty', 'Unit Price', 'Adjusted Q', 'Total Cost']);
    results.evaluations.forEach((e) => lines.push([e.tier, e.minQty, e.maxQtyLabel, e.unitPrice, e.adjustedQ, e.totalCost]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportDecisionToCSV(results, defaultPrefix = 'decision_theory') {
  const lines = [['ENVIRONMENT', results?.environment || 'ALL'], ['TYPE', results?.isCost ? 'COST' : 'PROFIT'], []];
  if (results?.certaintySummary) {
    lines.push(['CERTAINTY ANALYSIS', `Known State: ${results.certaintySummary.certainState}`], ['Rank', 'Alternative', 'Payoff', 'Gap From Optimal', 'Optimal']);
    results.certaintySummary.rankedRows.forEach((r) => lines.push([r.rank, r.alternative, r.payoff, r.gapFromOptimal, r.isOptimal ? 'YES' : 'NO']));
    lines.push([]);
  }
  if (Array.isArray(results?.uncertaintyCriteria) && results.uncertaintyCriteria.length > 0) {
    lines.push(['UNCERTAINTY CRITERIA'], ['Criterion', 'Best Alternative', 'Value']);
    results.uncertaintyCriteria.forEach((c) => lines.push([c.criterion, c.bestAlternative, c.value]));
  }
  if (results?.riskSummary) {
    lines.push([], ['RISK ANALYSIS (EMV / EOL)'], ['Alternative', 'EMV', 'EOL', 'Std Dev']);
    results.riskSummary.emvRows.forEach((r) => lines.push([r.alternative, r.emv, r.eol, r.stdDev]));
    if (results.riskSummary.mostLikelyFuture) {
      lines.push([`Most Likely Future (${results.riskSummary.mostLikelyFuture.state})`, results.riskSummary.mostLikelyFuture.bestAlternatives.join(', '), results.riskSummary.mostLikelyFuture.value]);
    }
    lines.push(['EVwPI', results.riskSummary.evwpi], ['EVPI', results.riskSummary.evpi]);
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportGameTheoryToCSV(results, defaultPrefix = 'game_theory') {
  const lines = [
    ['STRATEGY TYPE', results?.strategyType || ''],
    ['GAME VALUE (v*)', results?.gameValue ?? ''],
    [],
    ['ROW PLAYER PROBABILITIES'],
    results?.rowLabels || [],
    results?.rowProbabilities || [],
    [],
    ['COLUMN PLAYER PROBABILITIES'],
    results?.colLabels || [],
    results?.colProbabilities || [],
  ];
  downloadCSV(lines, defaultPrefix);
}

export function exportGoalProgrammingToCSV(results, defaultPrefix = 'goal_programming') {
  const lines = [['MODE', results?.mode || ''], ['GOALS SATISFIED', `${results?.totalAchievedGoals ?? 0} / ${results?.totalGoals ?? 0}`], [], ['DECISION VARIABLES']];
  Object.entries(results?.decisionVariables || {}).forEach(([k, v]) => lines.push([k, v]));
  lines.push([], ['GOAL ACHIEVEMENT SUMMARY'], ['Goal', 'Priority', 'Target', 'Achieved', 'd-', 'd+', 'Status']);
  (results?.goalOutcomes || []).forEach((g) => lines.push([g.label, `P${g.priority}`, g.target, g.achievedValue, g.dMinus, g.dPlus, g.status]));
  downloadCSV(lines, defaultPrefix);
}

export function exportNLPToCSV(results, defaultPrefix = 'nonlinear_programming') {
  const lines = [['METHOD', results?.method || ''], ['OPTIMIZATION', results?.isMax ? 'MAXIMIZE' : 'MINIMIZE']];
  if (results?.optimalX !== undefined) lines.push(['x*', results.optimalX]);
  if (results?.optimalX1 !== undefined) lines.push(['x1*', results.optimalX1], ['x2*', results.optimalX2]);
  if (results?.lambda !== undefined) lines.push(['λ*', results.lambda]);
  lines.push(['f*', results?.optimalZ ?? '']);
  downloadCSV(lines, defaultPrefix);
}

/* ── OM CSV Exporters ── */

export function exportSchedulingTheoryToCSV(results, defaultPrefix = 'scheduling_theory') {
  const lines = [['METHOD', results?.method || '']];
  if (results?.sequence) lines.push(['SEQUENCE', results.sequence.join(' -> ')]);
  if (results?.schedule) {
    lines.push([], ['SCHEDULE'], ['Job', 'Processing Time', 'Due Date', 'Completion (C)', 'Lateness (L)', 'Tardiness (T)']);
    results.schedule.forEach((j) => lines.push([j.job, j.p, j.d, j.completion, j.lateness, j.tardiness]));
  }
  if (results?.flowSchedule) {
    lines.push(['MAKESPAN (C_max)', results.makespan], [], ['FLOW SHOP SCHEDULE'], ['Job', 'M1 Start-End', 'M2 Start-End', ...(results.numMachines === 3 ? ['M3 Start-End'] : [])]);
    results.flowSchedule.forEach((r) => lines.push([r.job, `${r.m1Start}-${r.m1End}`, `${r.m2Start}-${r.m2End}`, ...(results.numMachines === 3 ? [`${r.m3Start}-${r.m3End}`] : [])]));
  }
  if (results?.machines) {
    lines.push(['MAKESPAN (C_max)', results.makespan], [], ['MACHINE LOADS'], ['Machine', 'Jobs', 'Load']);
    results.machines.forEach((m) => lines.push([m.machine, m.jobs.map((j) => j.job).join(', '), m.load]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportFacilityLocationToCSV(results, defaultPrefix = 'facility_location') {
  const lines = [['METHOD', results?.method || '']];
  if (results?.optimalX !== undefined) {
    lines.push(['OPTIMAL X*', results.optimalX], ['OPTIMAL Y*', results.optimalY], ['TOTAL WEIGHTED DISTANCE', results.totalWeightedDistance]);
  }
  if (results?.crossoverPoints) {
    lines.push([], ['VOLUME RANGES'], ['From Q', 'To Q', 'Best Site']);
    results.volumeRanges.forEach((r) => lines.push([r.from, r.toLabel, r.bestSite]));
  }
  if (results?.rankedSites) {
    lines.push([], ['SITE RANKINGS'], ['Rank', 'Site', 'Score']);
    results.rankedSites.forEach((s) => lines.push([s.rank, s.site, s.totalScore]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportFacilityLayoutToCSV(results, defaultPrefix = 'facility_layout') {
  const lines = [['METHOD', results?.method || '']];
  if (results?.initialCost !== undefined) {
    lines.push(['INITIAL COST', results.initialCost], ['FINAL COST', results.finalCost], ['REDUCTION %', `${results.reductionPct}%`]);
  }
  if (results?.workstations) {
    lines.push(['THEORETICAL MIN STATIONS', results.theoreticalMinStations], ['ACTUAL STATIONS', results.actualStations], ['LINE EFFICIENCY %', `${results.lineEfficiencyPct}%`], ['BALANCE DELAY %', `${results.balanceDelayPct}%`], [], ['WORKSTATIONS'], ['Station', 'Tasks', 'Time Used', 'Idle']);
    results.workstations.forEach((w) => lines.push([`Station ${w.station}`, w.tasks.map((t) => t.task).join(', '), w.timeUsed, w.idleTime]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportForecastingToCSV(results, defaultPrefix = 'forecasting_planning') {
  const lines = [['MODE', results?.mode || '']];
  if (results?.mode === 'AGGREGATE_PLANNING') {
    lines.push(['OPTIMAL STRATEGY', results.bestStrategy?.name || ''], ['OPTIMAL TOTAL COST', results.bestStrategy?.totalCost ?? '']);
    lines.push([], ['STRATEGY COMPARISON'], ['Strategy', 'Regular Cost', 'Overtime Cost', 'Subcontract Cost', 'Hire/Fire Cost', 'Holding/Backorder Cost', 'Total Cost']);
    (results.strategies || []).forEach((s) =>
      lines.push([
        s.name,
        s.totals.regularCost,
        s.totals.overtimeCost,
        s.totals.subcontractCost,
        s.totals.hireCost + s.totals.fireCost,
        s.totals.holdingCost + s.totals.backorderCost,
        s.totalCost,
      ])
    );
  } else {
    lines.push(['METHOD', results?.methodLabel || results?.method || ''], ['NEXT FORECAST', results?.nextForecast ?? '']);
    if (results?.diagnostics) {
      const d = results.diagnostics;
      lines.push(['MAD', d.mad], ['MSE', d.mse], ['RMSE', d.rmse], ['MAPE %', d.mape ?? 'N/A'], ['CFE', d.cfe], ['FINAL TRACKING SIGNAL', d.finalTrackingSignal]);
    }
    lines.push([], ['PERIOD DIAGNOSTICS'], ['Period', 'Actual', 'Forecast', 'Error', 'APE %', 'CFE', 'Tracking Signal']);
    (results?.rows || []).forEach((r) =>
      lines.push([r.period, r.demand, r.forecast ?? '—', r.error ?? '—', r.apePct ?? '—', r.cfe ?? '—', r.trackingSignal ?? '—'])
    );
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportCostBenefitToCSV(results, defaultPrefix = 'cost_benefit_analysis') {
  const lines = [['MODE', results?.mode || ''], ['DISCOUNT RATE %', results?.discountRatePct ?? ''], ['HORIZON (YRS)', results?.horizon ?? '']];
  if (results?.mode === 'INCREMENTAL_BCR') {
    lines.push(['OPTIMAL ALTERNATIVE', results.optimalAlternative || '']);
    lines.push([], ['ALTERNATIVES'], ['Alternative', 'PW Net Benefits', 'PW Costs', 'NPV', 'BCR', 'Passes Do-Nothing']);
    (results.alternatives || []).forEach((a) => lines.push([a.name, a.pwNetBenefits, a.pwCosts, a.npv, a.bcr ?? 'N/A', a.passesDoNothing ? 'YES' : 'NO']));
  } else {
    lines.push(
      ['DECISION', results?.decision || ''],
      ['NPV', results?.npv ?? ''],
      ['ANNUAL WORTH', results?.annualWorth ?? ''],
      ['CONVENTIONAL BCR', results?.conventionalBCR ?? 'N/A'],
      ['MODIFIED BCR', results?.modifiedBCR ?? 'N/A'],
      ['IRR %', results?.irrPct ?? 'N/A'],
      ['PROFITABILITY INDEX', results?.profitabilityIndex ?? 'N/A'],
      ['SIMPLE PAYBACK (YRS)', results?.simplePaybackYears ?? 'N/A'],
      ['DISCOUNTED PAYBACK (YRS)', results?.discountedPaybackYears ?? 'N/A']
    );
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportLeanQualityToCSV(results, defaultPrefix = 'lean_quality') {
  const lines = [['MODE', results?.mode || '']];
  if (results?.mode === 'OEE_TEEP') {
    lines.push(['OEE %', `${results.oeePct}%`], ['TEEP %', `${results.teepPct}%`], ['AVAILABILITY %', `${results.availabilityPct}%`], ['PERFORMANCE %', `${results.performancePct}%`], ['QUALITY %', `${results.qualityPct}%`]);
  } else if (results?.mode === 'RELIABILITY') {
    lines.push(['MTBF', results.mtbf], ['MTTR', results.mttr], ['INHERENT AVAILABILITY %', `${results.inherentAvailabilityPct}%`], ['SERIES RELIABILITY %', `${results.seriesReliabilityPct}%`], ['PARALLEL RELIABILITY %', `${results.parallelReliabilityPct}%`]);
  } else if (results?.mode === 'LEAN_FLOW') {
    lines.push(['TAKT TIME (MIN)', results.taktTimeMin], ['KANBAN CONTAINERS', results.kanbanContainers], ['PROCESS CYCLE EFFICIENCY %', `${results.pcePct}%`], ['ROLLED THROUGHPUT YIELD %', `${results.rtyPct}%`]);
  } else if (results?.mode === 'FMEA_PARETO') {
    lines.push(['SUB-MODE', results.subMode]);
    if (results.subMode === 'FMEA') {
      lines.push([], ['Rank', 'Failure Mode', 'S', 'O', 'D', 'RPN', 'Risk Tier']);
      (results.rows || []).forEach((r) => lines.push([r.rank, r.failureMode, r.severity, r.occurrence, r.detection, r.rpn, r.riskTier]));
    } else {
      lines.push([], ['Rank', 'Cause', 'Frequency', 'Share %', 'Cumulative %', 'Class']);
      (results.rows || []).forEach((r) => lines.push([r.rank, r.cause, r.frequency, r.pctShare, r.cumulativePct, r.classification]));
    }
  } else if (results?.mode === 'CAPABILITY_SPC') {
    lines.push(['SUB-MODE', results.subMode]);
    if (results.subMode === 'CAPABILITY') {
      lines.push(['Cp', results.cp], ['Cpk', results.cpk], ['Pp', results.pp ?? 'N/A'], ['Ppk', results.ppk ?? 'N/A'], ['SIGMA LEVEL', results.sigmaLevel], ['DPMO', results.dpmo], ['VERDICT', results.verdict]);
    } else {
      lines.push(['CHART TYPE', results.chartType], ['IN STATISTICAL CONTROL', results.processInControl ? 'YES' : 'NO'], ['OUT OF CONTROL SUBGROUPS', (results.outOfControlSubgroups || []).join(', ') || 'NONE']);
    }
  } else if (results?.mode === 'TPM_PM_SMED') {
    lines.push(['SUB-MODE', results.subMode]);
    if (results.subMode === 'PM_WEIBULL') {
      lines.push(
        ['OPTIMAL PM INTERVAL', results.optimalInterval?.interval ?? ''],
        ['MIN EXPECTED COST / PERIOD', results.optimalInterval?.costPerPeriod ?? ''],
        ['PM COMPLIANCE %', `${results.pmCompliancePct ?? ''}%`],
        ['WEIBULL R(t) %', results.weibull ? `${results.weibull.reliabilityPct}%` : 'N/A'],
        ['WEIBULL PHASE', results.weibull ? results.weibull.phase : 'N/A']
      );
      lines.push([], ['Interval', 'Failure Prob', 'Expected Cycle Cost', 'Cost per Period']);
      (results.intervals || []).forEach((r) => lines.push([r.interval, r.failureProb, r.expectedCycleCost, r.costPerPeriod]));
    } else {
      lines.push(
        ['BEFORE INTERNAL (MIN)', results.beforeInternalMin],
        ['AFTER INTERNAL (MIN)', results.afterInternalMin],
        ['INTERNAL REDUCTION (MIN)', results.internalReductionMin],
        ['INTERNAL REDUCTION %', `${results.internalReductionPct}%`],
        ['PROJECTED AVAILABILITY GAIN %', `+${results.availabilityGainPct}%`]
      );
      lines.push([], ['Task', 'Before (min)', 'Before Type', 'After (min)', 'After Type', 'Internal Saved']);
      (results.tasks || []).forEach((t) => lines.push([t.name, t.beforeMinutes, t.beforeType, t.afterMinutes, t.afterType, t.internalSaved]));
    }
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportSixSigmaToCSV(results, defaultPrefix = 'six_sigma_doe') {
  const lines = [['MODE', results?.mode || '']];
  if (results?.mode === 'HYPOTHESIS_ANOVA') {
    lines.push(['SUB-MODE', results.subMode], ['ALPHA', results.alpha], ['VERDICT', results.verdict], ['P-VALUE', results.pValue]);
    if (results.subMode === 'ONE_WAY_ANOVA') {
      lines.push(['F-STATISTIC', results.fStat], ['F-CRIT', results.fCrit], ['R-SQUARED %', `${results.rSquaredPct}%`]);
      lines.push([], ['Group', 'n', 'Mean', 'Std Dev']);
      (results.groups || []).forEach((g) => lines.push([g.label, g.n, g.mean, g.stdDev]));
    } else {
      lines.push(['t-STATISTIC', results.tStat], ['t-CRIT', results.tCritLabel], ['DF', results.df]);
    }
  } else if (results?.mode === 'GAGE_RR') {
    lines.push(['%GRR', `${results.pctGRR}%`], ['%TOLERANCE GRR', results.pctTolGRR !== null ? `${results.pctTolGRR}%` : 'N/A'], ['NDC', results.ndc], ['AIAG VERDICT', results.aiagVerdict]);
    lines.push([], ['Source', 'Std Dev', 'Study Var (6s)', '%Study Var', '%Tolerance']);
    (results.components || []).forEach((c) => lines.push([c.source, c.stdDev, c.studyVar6s, `${c.pctStudyVar}%`, c.pctTolerance !== null ? `${c.pctTolerance}%` : 'N/A']));
  } else if (results?.mode === 'DOE_FACTORIAL') {
    lines.push(['DESIGN', `2^${results.numFactors}`], ['REPLICATES', results.replicates], ['EQUATION', results.regressionEquation], ['OPTIMAL RUN', results.optimalRun?.label || ''], ['OPTIMAL MEAN', results.optimalRun?.mean ?? '']);
    lines.push([], ['Term', 'Label', 'Effect', 'Coded Coeff', 'Sum of Squares', '% Contribution']);
    (results.effects || []).forEach((e) => lines.push([e.code, e.label, e.effect, e.coeff, e.ss, `${e.pctContribution}%`]));
  }
  downloadCSV(lines, defaultPrefix);
}

export function exportAhpToCSV(results, defaultPrefix = 'ahp_analysis') {
  const ca = results?.criteriaAnalysis;
  const lines = [
    ['GOAL', results?.goal || ''],
    ['SCOPE', results?.scope || ''],
    ['PRIMARY RECOMMENDATION', results?.primaryRecommendation || ''],
    ['ALL CONSISTENT (CR < 0.10)', results?.allConsistent ? 'YES' : 'NO'],
  ];

  if (ca) {
    lines.push([], ['CRITERIA PAIRWISE MATRIX (A)']);
    lines.push(['Criterion', ...ca.labels]);
    ca.displayMatrix.forEach((row, i) => lines.push([ca.labels[i], ...row]));
    lines.push(['Column Sum', ...ca.colSums.map((v) => Number(v.toFixed(6)))]);

    lines.push([], ['CRITERIA PRIORITY VECTOR & CONSISTENCY']);
    lines.push(['Rank', 'Criterion', 'Priority Weight (w)', 'Percent %', 'Geo Mean Weight', 'Weighted Sum (Aw)', 'Consistency Vector (Aw/w)']);
    ca.ranked.forEach((r) => {
      lines.push([
        r.rank,
        r.label,
        Number(r.weight.toFixed(6)),
        `${r.pct.toFixed(2)}%`,
        Number(r.geoWeight.toFixed(6)),
        Number(ca.weightedSum[r.index].toFixed(6)),
        Number(ca.consistencyVector[r.index].toFixed(6)),
      ]);
    });
    lines.push(
      [],
      ['LAMBDA MAX', Number(ca.lambdaMax.toFixed(6))],
      ['CI', Number(ca.ci.toFixed(6))],
      ['RI', ca.ri],
      ['CR', Number(ca.cr.toFixed(6))],
      ['STATUS', ca.isConsistent ? 'CONSISTENT (CR < 0.10)' : 'INCONSISTENT (CR >= 0.10)']
    );
  }

  if (results?.scope === 'FULL_HIERARCHY' && Array.isArray(results.alternativeAnalyses)) {
    results.alternativeAnalyses.forEach((aa) => {
      lines.push([], [`ALTERNATIVES UNDER CRITERION: ${aa.criterionLabel} (w=${aa.criterionWeight.toFixed(4)})`]);
      lines.push(['Criterion CR', Number(aa.cr.toFixed(6)), aa.isConsistent ? 'CONSISTENT' : 'INCONSISTENT']);
      lines.push(['Alternative', ...aa.labels, 'Local Weight', 'Percent %']);
      aa.displayMatrix.forEach((row, i) => {
        lines.push([aa.labels[i], ...row, Number(aa.weights[i].toFixed(6)), `${(aa.weights[i] * 100).toFixed(2)}%`]);
      });
    });

    lines.push([], ['FINAL SYNTHESIS RANKING (S = P * w)']);
    lines.push(['Rank', 'Alternative', ...(results.criteriaLabels || []), 'Global Score', 'Percent %']);
    (results.finalRanking || []).forEach((r) => {
      lines.push([
        r.rank,
        r.label,
        ...r.contributions.map((c) => Number(c.toFixed(6))),
        Number(r.globalScore.toFixed(6)),
        `${r.pct.toFixed(2)}%`,
      ]);
    });
  }

  downloadCSV(lines, defaultPrefix);
}


/* ── Visual Studio SVG / PNG / JSON Diagram Exports ── */
export {
  exportDiagramSVG,
  exportDiagramPNG,
  exportVisualConfigJSON,
  parseImportedVisualJSON,
} from './visual/diagramExportService';
