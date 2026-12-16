/**
 * queueingSimEngine.js
 * Discrete-time / event stochastic queueing simulator for M/M/1, M/M/s, M/M/1/K, M/M/s/K.
 * Tracks animated customer tokens, server busy/idle states, blocked customers, and running averages.
 */

function sampleExp(rate) {
  const safeRate = Math.max(0.01, Number(rate) || 1);
  const u = Math.max(1e-7, Math.random());
  return -Math.log(u) / safeRate;
}

export function createQueueingSimState({
  model = 'M/M/1',
  lambda = 4,
  mu = 5,
  servers = 1,
  capacity = 8,
} = {}) {
  const isMulti = model === 'M/M/S' || model === 'M/M/S/K';
  const isFiniteCap = model === 'M/M/1/K' || model === 'M/M/S/K';
  const s = isMulti ? Math.max(1, Math.min(8, Math.round(servers))) : 1;
  const K = isFiniteCap ? Math.max(s, Math.min(30, Math.round(capacity))) : null;

  return {
    model,
    lambda: Math.max(0.1, Number(lambda) || 1),
    mu: Math.max(0.1, Number(mu) || 1),
    s,
    K,
    simTime: 0,
    nextCustomerId: 1,
    nextArrivalIn: sampleExp(lambda),
    queue: [], // waiting customer objects
    serversState: Array.from({ length: s }, (_, idx) => ({
      serverIdx: idx,
      customer: null,
      remainingService: 0,
      totalService: 1,
      busyTime: 0,
    })),
    recentDepartures: [], // fading departed customer tokens
    recentBlocked: [],    // fading blocked/balked tokens
    // Time-weighted integrals for live L_s, L_q, P_0
    areaSystem: 0,
    areaQueue: 0,
    idleTime: 0,
    arrivedCount: 0,
    servedCount: 0,
    blockedCount: 0,
    totalWaitSum: 0,
    totalSystemSum: 0,
  };
}

/**
 * Advances simulation by dtSim time units (clamped safely for frame drops).
 */
export function stepQueueingSim(prev, dtRaw = 0.05) {
  const dt = Math.max(0, Math.min(0.25, dtRaw));
  if (dt <= 0) return prev;

  const state = {
    ...prev,
    queue: prev.queue.map((c) => ({ ...c })),
    serversState: prev.serversState.map((srv) => ({
      ...srv,
      customer: srv.customer ? { ...srv.customer } : null,
    })),
    recentDepartures: prev.recentDepartures
      .map((d) => ({ ...d, ttl: d.ttl - dt }))
      .filter((d) => d.ttl > 0),
    recentBlocked: prev.recentBlocked
      .map((b) => ({ ...b, ttl: b.ttl - dt }))
      .filter((b) => b.ttl > 0),
  };

  // Break dt into small sub-steps for crisp event ordering
  const subSteps = Math.max(1, Math.ceil(dt / 0.04));
  const subDt = dt / subSteps;

  for (let step = 0; step < subSteps; step++) {
    const busyCount = state.serversState.filter((srv) => srv.customer !== null).length;
    const inSystem = state.queue.length + busyCount;

    state.areaSystem += inSystem * subDt;
    state.areaQueue += state.queue.length * subDt;
    if (inSystem === 0) state.idleTime += subDt;
    state.simTime += subDt;

    // Advance servers
    state.serversState.forEach((srv) => {
      if (srv.customer) {
        srv.busyTime += subDt;
        srv.remainingService -= subDt;
        if (srv.remainingService <= 0) {
          const finished = srv.customer;
          state.servedCount += 1;
          state.totalSystemSum += state.simTime - finished.arrivalTime;
          state.recentDepartures.push({
            id: finished.id,
            serverIdx: srv.serverIdx,
            ttl: 0.9,
          });
          srv.customer = null;
          srv.remainingService = 0;

          // Pull next from queue if any
          if (state.queue.length > 0) {
            const nextCust = state.queue.shift();
            state.totalWaitSum += state.simTime - nextCust.arrivalTime;
            const svcTime = sampleExp(state.mu);
            srv.customer = { ...nextCust, serviceStartTime: state.simTime };
            srv.remainingService = svcTime;
            srv.totalService = svcTime;
          }
        }
      }
    });

    // Advance arrival clock
    state.nextArrivalIn -= subDt;
    while (state.nextArrivalIn <= 0) {
      const custId = state.nextCustomerId++;
      state.arrivedCount += 1;
      const currentBusy = state.serversState.filter((srv) => srv.customer !== null).length;
      const currentTotal = state.queue.length + currentBusy;

      if (state.K !== null && currentTotal >= state.K) {
        state.blockedCount += 1;
        state.recentBlocked.push({ id: custId, ttl: 1.0 });
      } else {
        const freeSrv = state.serversState.find((srv) => srv.customer === null);
        if (freeSrv) {
          const svcTime = sampleExp(state.mu);
          freeSrv.customer = {
            id: custId,
            arrivalTime: state.simTime,
            serviceStartTime: state.simTime,
          };
          freeSrv.remainingService = svcTime;
          freeSrv.totalService = svcTime;
        } else {
          state.queue.push({
            id: custId,
            arrivalTime: state.simTime,
          });
        }
      }

      state.nextArrivalIn += sampleExp(state.lambda);
    }
  }

  return state;
}

export function computeLiveSimMetrics(state) {
  const t = Math.max(1e-6, state.simTime);
  const busyTotal = state.serversState.reduce((sum, srv) => sum + srv.busyTime, 0);
  const simRho = busyTotal / (state.s * t);
  const simLs = state.areaSystem / t;
  const simLq = state.areaQueue / t;
  const simP0 = state.idleTime / t;
  const simPBlock = state.arrivedCount > 0 ? state.blockedCount / state.arrivedCount : 0;
  const simWs = state.servedCount > 0 ? state.totalSystemSum / state.servedCount : 0;
  const enteredCount = state.arrivedCount - state.blockedCount;
  const simWq = enteredCount > 0 ? state.totalWaitSum / enteredCount : 0;

  return {
    simTime: state.simTime,
    simRho,
    simLs,
    simLq,
    simWs,
    simWq,
    simP0,
    simPBlock,
    arrivedCount: state.arrivedCount,
    servedCount: state.servedCount,
    blockedCount: state.blockedCount,
    currentInQueue: state.queue.length,
    currentBusy: state.serversState.filter((srv) => srv.customer !== null).length,
  };
}
