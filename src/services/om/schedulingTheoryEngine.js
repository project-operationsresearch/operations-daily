/**
 * Scheduling Theory Engine (OM)
 * 1. SINGLE_MACHINE: SPT, EDD, WSPT, MOORE_HODGSON (min tardy jobs), LPT, LDD, FIFO, LIFO, CR
 * 2. FLOW_SHOP: Johnson's Rule for F2 || C_max and F3 || C_max (special-case reduction)
 * 3. PARALLEL_MACHINES: LPT heuristic for Pm || C_max
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

function evaluateSingleMachineSequence(seqJobs) {
  let t = 0;
  let sumFlow = 0;
  let sumWeightedFlow = 0;
  let sumWeights = 0;
  let maxLateness = -Infinity;
  let maxTardiness = 0;
  let totalTardiness = 0;
  let numTardy = 0;

  const schedule = seqJobs.map((j, idx) => {
    const start = round(t);
    t = round(t + j.p);
    const completion = t;
    const lateness = round(completion - j.d);
    const tardiness = round(Math.max(0, lateness));
    const isTardy = tardiness > 1e-7;
    if (isTardy) numTardy++;
    sumFlow += completion;
    sumWeightedFlow += j.w * completion;
    sumWeights += j.w;
    if (lateness > maxLateness) maxLateness = lateness;
    if (tardiness > maxTardiness) maxTardiness = tardiness;
    totalTardiness += tardiness;

    return {
      order: idx + 1,
      job: j.job,
      p: j.p,
      d: j.d,
      w: j.w,
      start,
      completion,
      lateness,
      tardiness,
      isTardy,
    };
  });

  const n = seqJobs.length;
  const makespan = round(t);
  return {
    sequence: seqJobs.map((j) => j.job),
    schedule,
    makespan,
    totalFlowTime: round(sumFlow),
    meanFlowTime: round(sumFlow / n),
    weightedMeanFlowTime: round(sumWeightedFlow / (sumWeights || 1)),
    maxLateness: round(maxLateness),
    maxTardiness: round(maxTardiness),
    totalTardiness: round(totalTardiness),
    numTardy,
    avgWIP: makespan > 0 ? round(sumFlow / makespan) : 0,
  };
}

export function solveSingleMachine({ jobs = [], rule = 'SPT' }) {
  if (!Array.isArray(jobs) || jobs.length < 2) {
    return { error: 'Single-Machine Scheduling requires at least 2 jobs.' };
  }
  const cleanJobs = [];
  const seen = new Set();
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    const name = String(j.job || `J${i + 1}`).trim().toUpperCase();
    if (!name) return { error: `Job #${i + 1} needs a valid Job ID.` };
    if (seen.has(name)) return { error: `Duplicate Job ID "${name}".` };
    seen.add(name);
    const rawDue = j.dueDate ?? j.d;
    const rawWeight = j.weight ?? j.w ?? 1;
    const p = Number(j.processingTime ?? j.p);
    if (rawDue === null || rawDue === undefined || String(rawDue).trim() === '') {
      return { error: `Job "${name}" requires a valid due date (≥ 0).` };
    }
    const d = Number(rawDue);
    const w = Number(rawWeight);
    if (!Number.isFinite(p) || p <= 0) return { error: `Job "${name}" processing time must be > 0.` };
    if (!Number.isFinite(d) || d < 0) return { error: `Job "${name}" due date must be ≥ 0.` };
    if (!Number.isFinite(w) || w <= 0) return { error: `Job "${name}" weight must be > 0.` };
    cleanJobs.push({ job: name, p, d, w });
  }

  const normRule = String(rule || 'SPT').toUpperCase();
  const sptSeq = [...cleanJobs].sort((a, b) => a.p - b.p || a.d - b.d);
  const eddSeq = [...cleanJobs].sort((a, b) => a.d - b.d || a.p - b.p);
  const wsptSeq = [...cleanJobs].sort((a, b) => b.w / b.p - a.w / a.p || a.p - b.p);
  const lptSeq = [...cleanJobs].sort((a, b) => b.p - a.p || a.d - b.d);
  const lddSeq = [...cleanJobs].sort((a, b) => b.d - a.d || a.p - b.p);
  const fifoSeq = [...cleanJobs];
  const lifoSeq = [...cleanJobs].reverse();

  // Moore–Hodgson Algorithm (minimizes number of tardy jobs)
  const mooreLogs = [];
  let onTime = [];
  const tardy = [];
  let curTime = 0;
  for (const job of eddSeq) {
    onTime.push(job);
    curTime = round(curTime + job.p);
    if (curTime > job.d + 1e-9) {
      let maxIdx = 0;
      for (let k = 1; k < onTime.length; k++) {
        if (onTime[k].p > onTime[maxIdx].p) maxIdx = k;
      }
      const removed = onTime.splice(maxIdx, 1)[0];
      curTime = round(curTime - removed.p);
      tardy.push(removed);
      mooreLogs.push({
        addedJob: job.job,
        removedJob: removed.job,
        removedP: removed.p,
        newCompletion: curTime,
      });
    } else {
      mooreLogs.push({
        addedJob: job.job,
        removedJob: null,
        newCompletion: curTime,
      });
    }
  }
  const mooreSeq = [...onTime, ...tardy];

  // Critical Ratio (dynamic dispatching: CR_j(t) = (d_j - t) / p_j, smallest CR first)
  const crLogs = [];
  const crRemaining = [...cleanJobs];
  const crSeq = [];
  let crTime = 0;
  while (crRemaining.length > 0) {
    const scored = crRemaining.map((j) => ({
      job: j,
      cr: round((j.d - crTime) / j.p),
    }));
    scored.sort((a, b) => a.cr - b.cr || a.job.d - b.job.d || a.job.p - b.job.p);
    const picked = scored[0];
    crLogs.push({
      time: crTime,
      chosenJob: picked.job.job,
      chosenCR: picked.cr,
      candidates: scored.map((s) => `${s.job.job}: ${s.cr}`).join(', '),
    });
    crSeq.push(picked.job);
    crTime = round(crTime + picked.job.p);
    const idx = crRemaining.findIndex((j) => j.job === picked.job.job);
    crRemaining.splice(idx, 1);
  }

  const ruleEvals = {
    SPT: evaluateSingleMachineSequence(sptSeq),
    EDD: evaluateSingleMachineSequence(eddSeq),
    WSPT: evaluateSingleMachineSequence(wsptSeq),
    MOORE_HODGSON: evaluateSingleMachineSequence(mooreSeq),
    LPT: evaluateSingleMachineSequence(lptSeq),
    LDD: evaluateSingleMachineSequence(lddSeq),
    FIFO: evaluateSingleMachineSequence(fifoSeq),
    LIFO: evaluateSingleMachineSequence(lifoSeq),
    CR: evaluateSingleMachineSequence(crSeq),
  };

  const chosen = ruleEvals[normRule] || ruleEvals.SPT;

  const comparison = Object.entries(ruleEvals).map(([rKey, ev]) => ({
    rule: rKey,
    sequence: ev.sequence.join(' → '),
    meanFlowTime: ev.meanFlowTime,
    weightedMeanFlowTime: ev.weightedMeanFlowTime,
    maxLateness: ev.maxLateness,
    numTardy: ev.numTardy,
    totalTardiness: ev.totalTardiness,
  }));

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Single-Machine Job Data',
      description: `RULE: ${normRule} · ${cleanJobs.length} JOBS`,
      jobs: cleanJobs,
      rule: normRule,
    },
    {
      stepIndex: 2,
      type: 'SEQUENCE_TRACE',
      title: `${normRule} Sequencing & Completion Analysis`,
      description: `OPTIMAL SEQUENCE: ${chosen.sequence.join(' → ')}`,
      rule: normRule,
      mooreLogs: normRule === 'MOORE_HODGSON' ? mooreLogs : null,
      crLogs: normRule === 'CR' ? crLogs : null,
      ...chosen,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final Single-Machine Schedule & Dispatching Benchmark',
      description: `MEAN FLOW TIME = ${chosen.meanFlowTime} · L_max = ${chosen.maxLateness} · TARDY JOBS = ${chosen.numTardy}`,
      method: `SINGLE_MACHINE_${normRule}`,
      rule: normRule,
      comparison,
      ...chosen,
    },
  ];

  return {
    method: `SINGLE_MACHINE_${normRule}`,
    rule: normRule,
    comparison,
    ...chosen,
    steps,
  };
}

export function solveFlowShopJohnson({ jobs = [], numMachines = 2 }) {
  const mCount = Number(numMachines) === 3 ? 3 : 2;
  if (!Array.isArray(jobs) || jobs.length < 2) {
    return { error: "Johnson's Rule Flow Shop requires at least 2 jobs." };
  }

  const clean = [];
  const seen = new Set();
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    const name = String(j.job || `J${i + 1}`).trim().toUpperCase();
    if (!name || seen.has(name)) return { error: `Unique Job ID required at row ${i + 1}.` };
    seen.add(name);
    const m1 = Number(j.m1);
    const m2 = Number(j.m2);
    const m3 = mCount === 3 ? Number(j.m3) : 0;
    if (!Number.isFinite(m1) || m1 < 0 || !Number.isFinite(m2) || m2 < 0 || (mCount === 3 && (!Number.isFinite(m3) || m3 < 0))) {
      return { error: `Job "${name}" machine processing times must be non-negative numbers.` };
    }
    clean.push({ job: name, m1, m2, m3 });
  }

  let specialCaseSatisfied = true;
  if (mCount === 3) {
    const minM1 = Math.min(...clean.map((x) => x.m1));
    const maxM2 = Math.max(...clean.map((x) => x.m2));
    const minM3 = Math.min(...clean.map((x) => x.m3));
    specialCaseSatisfied = minM1 >= maxM2 || minM3 >= maxM2;
  }

  const remaining = clean.map((j) => ({
    ...j,
    a: mCount === 3 ? round(j.m1 + j.m2) : j.m1,
    b: mCount === 3 ? round(j.m2 + j.m3) : j.m2,
  }));

  const front = [];
  const back = [];
  const placementLog = [];

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestSide = 'A';
    let bestVal = Infinity;

    remaining.forEach((item, idx) => {
      if (item.a < bestVal - 1e-9) {
        bestVal = item.a;
        bestIdx = idx;
        bestSide = 'A';
      }
      if (item.b < bestVal - 1e-9) {
        bestVal = item.b;
        bestIdx = idx;
        bestSide = 'B';
      }
    });

    const chosen = remaining.splice(bestIdx, 1)[0];
    if (bestSide === 'A') {
      front.push(chosen);
      placementLog.push({ job: chosen.job, minTime: bestVal, machine: mCount === 3 ? 'Virtual M1 (A)' : 'Machine 1', position: 'FRONT' });
    } else {
      back.unshift(chosen);
      placementLog.push({ job: chosen.job, minTime: bestVal, machine: mCount === 3 ? 'Virtual M2 (B)' : 'Machine 2', position: 'BACK' });
    }
  }

  const ordered = [...front, ...back];
  let m1EndPrev = 0;
  let m2EndPrev = 0;
  let m3EndPrev = 0;
  let totalProcM1 = 0;
  let totalProcM2 = 0;
  let totalProcM3 = 0;

  const flowSchedule = ordered.map((j) => {
    const m1Start = round(m1EndPrev);
    const m1End = round(m1Start + j.m1);
    const m2Start = round(Math.max(m1End, m2EndPrev));
    const m2End = round(m2Start + j.m2);
    const m3Start = mCount === 3 ? round(Math.max(m2End, m3EndPrev)) : 0;
    const m3End = mCount === 3 ? round(m3Start + j.m3) : 0;

    m1EndPrev = m1End;
    m2EndPrev = m2End;
    m3EndPrev = m3End;
    totalProcM1 += j.m1;
    totalProcM2 += j.m2;
    totalProcM3 += j.m3;

    return {
      job: j.job,
      m1: j.m1,
      m2: j.m2,
      m3: j.m3,
      m1Start,
      m1End,
      m2Start,
      m2End,
      m3Start,
      m3End,
    };
  });

  const makespan = mCount === 3 ? m3EndPrev : m2EndPrev;
  const idleM1 = round(makespan - totalProcM1);
  const idleM2 = round(makespan - totalProcM2);
  const idleM3 = mCount === 3 ? round(makespan - totalProcM3) : 0;

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: `${mCount}-Machine Flow Shop Job Matrix`,
      description: `JOHNSON'S RULE (F${mCount} || C_max) · ${clean.length} JOBS`,
      numMachines: mCount,
      jobs: remaining.length === 0 ? clean : [],
      specialCaseSatisfied,
    },
    {
      stepIndex: 2,
      type: 'JOHNSON_STEPS',
      title: "Johnson's Optimal Sequence Construction",
      description: `SEQUENCE: ${ordered.map((j) => j.job).join(' → ')}`,
      numMachines: mCount,
      specialCaseSatisfied,
      surrogateTimes: ordered.map((j) => ({ job: j.job, a: j.a, b: j.b })),
      placementLog,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Flow Shop Schedule, Makespan & Machine Idle Time',
      description: `MAKESPAN C_max = ${makespan}`,
      method: `FLOW_SHOP_F${mCount}`,
      numMachines: mCount,
      specialCaseSatisfied,
      sequence: ordered.map((j) => j.job),
      flowSchedule,
      makespan,
      idleM1,
      idleM2,
      idleM3,
    },
  ];

  return {
    method: `FLOW_SHOP_F${mCount}`,
    numMachines: mCount,
    specialCaseSatisfied,
    sequence: ordered.map((j) => j.job),
    flowSchedule,
    makespan,
    idleM1,
    idleM2,
    idleM3,
    steps,
  };
}

export function solveParallelMachinesLPT({ jobs = [], numMachines = 2 }) {
  const m = Math.floor(Number(numMachines));
  if (!Number.isInteger(m) || m < 2 || m > 8) {
    return { error: 'Parallel Machines LPT requires between 2 and 8 identical machines.' };
  }
  if (!Array.isArray(jobs) || jobs.length < 2) {
    return { error: 'Parallel Machines LPT requires at least 2 jobs.' };
  }

  const clean = [];
  const seen = new Set();
  for (let i = 0; i < jobs.length; i++) {
    const j = jobs[i];
    const name = String(j.job || `J${i + 1}`).trim().toUpperCase();
    if (!name || seen.has(name)) return { error: `Unique Job ID required at row ${i + 1}.` };
    seen.add(name);
    const p = Number(j.processingTime ?? j.p);
    if (!Number.isFinite(p) || p <= 0) return { error: `Job "${name}" processing time must be > 0.` };
    clean.push({ job: name, p });
  }

  const sorted = [...clean].sort((a, b) => b.p - a.p);
  const machines = Array.from({ length: m }, (_, i) => ({
    machine: `M${i + 1}`,
    jobs: [],
    load: 0,
  }));

  const assignmentLog = [];
  sorted.forEach((jobObj, idx) => {
    let minIdx = 0;
    for (let k = 1; k < m; k++) {
      if (machines[k].load < machines[minIdx].load - 1e-9) minIdx = k;
    }
    const start = round(machines[minIdx].load);
    const end = round(start + jobObj.p);
    machines[minIdx].jobs.push({ job: jobObj.job, p: jobObj.p, start, end });
    machines[minIdx].load = end;
    assignmentLog.push({
      step: idx + 1,
      job: jobObj.job,
      p: jobObj.p,
      assignedMachine: machines[minIdx].machine,
      start,
      end,
    });
  });

  const makespan = round(Math.max(...machines.map((mc) => mc.load)));
  const totalProc = clean.reduce((acc, j) => acc + j.p, 0);
  const lowerBound = round(Math.max(sorted[0].p, totalProc / m));
  const utilizationPct = makespan > 0 ? round((totalProc / (m * makespan)) * 100, 2) : 0;

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Identical Parallel Machines Job Data',
      description: `LPT HEURISTIC (P${m} || C_max) · ${clean.length} JOBS · ${m} MACHINES`,
      numMachines: m,
      jobs: clean,
    },
    {
      stepIndex: 2,
      type: 'LPT_ASSIGNMENTS',
      title: 'Longest Processing Time (LPT) Dispatch Trace',
      description: 'ASSIGN LARGEST UNSCHEDULED JOB TO LEAST-LOADED MACHINE',
      assignmentLog,
      lowerBound,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final Parallel Machine Schedule & Makespan',
      description: `MAKESPAN C_max = ${makespan} (LOWER BOUND = ${lowerBound} · UTILIZATION = ${utilizationPct}%)`,
      method: 'PARALLEL_LPT',
      numMachines: m,
      machines,
      makespan,
      lowerBound,
      utilizationPct,
    },
  ];

  return {
    method: 'PARALLEL_LPT',
    numMachines: m,
    machines,
    makespan,
    lowerBound,
    utilizationPct,
    steps,
  };
}
