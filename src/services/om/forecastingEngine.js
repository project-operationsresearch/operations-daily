/**
 * Forecasting & Aggregate Planning Engine (OM)
 * 1. Time-Series Forecasting & Bias Diagnostics:
 *    - Simple Moving Average (SMA)
 *    - Weighted Moving Average (WMA)
 *    - Single Exponential Smoothing (SES)
 *    - Holt's Double Exponential Smoothing (Trend)
 *    - Linear Regression Trend + Optional Multiplicative Seasonal Indexes
 *    - Period Error, MAD, MSE, RMSE, MAPE, CFE, and Tracking Signal
 * 2. Aggregate Production Planning:
 *    - Chase Strategy, Level Strategy, and Mixed Strategy comparison
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

function parsePeriods(rawPeriods = []) {
  if (!Array.isArray(rawPeriods) || rawPeriods.length === 0) {
    return { error: 'Please provide historical demand periods.' };
  }
  const parsed = [];
  for (let i = 0; i < rawPeriods.length; i++) {
    const item = rawPeriods[i];
    const demandRaw = typeof item === 'object' && item !== null ? item.demand : item;
    const demand = Number(demandRaw);
    if (!Number.isFinite(demand)) {
      return { error: `Period ${i + 1} requires a valid numeric demand value.` };
    }
    const label =
      typeof item === 'object' && item !== null && String(item.period || '').trim()
        ? String(item.period).trim()
        : `P${i + 1}`;
    parsed.push({ t: i + 1, period: label, demand });
  }
  return { periods: parsed };
}

function computeDiagnostics(rows, trackingThreshold = 4) {
  let count = 0;
  let cfe = 0;
  let cumAbs = 0;
  let cumSq = 0;
  let apeSum = 0;
  let apeCount = 0;
  let maxAbsTS = 0;
  const outOfControlPeriods = [];

  const enriched = rows.map((row) => {
    if (row.forecast === null || row.forecast === undefined || !Number.isFinite(row.forecast)) {
      return {
        ...row,
        error: null,
        absError: null,
        sqError: null,
        apePct: null,
        cfe: null,
        runningMad: null,
        trackingSignal: null,
        tsOutOfControl: false,
      };
    }

    count += 1;
    const err = row.demand - row.forecast;
    const absErr = Math.abs(err);
    const sqErr = err * err;
    cfe += err;
    cumAbs += absErr;
    cumSq += sqErr;
    const runningMad = cumAbs / count;
    const ts = runningMad > 1e-9 ? cfe / runningMad : 0;
    const outOfCtrl = Math.abs(ts) > trackingThreshold;
    if (Math.abs(ts) > maxAbsTS) maxAbsTS = Math.abs(ts);
    if (outOfCtrl) outOfControlPeriods.push(row.period);

    let apePct = null;
    if (Math.abs(row.demand) > 1e-9) {
      apePct = (absErr / Math.abs(row.demand)) * 100;
      apeSum += apePct;
      apeCount += 1;
    }

    return {
      ...row,
      forecast: round(row.forecast, 4),
      error: round(err, 4),
      absError: round(absErr, 4),
      sqError: round(sqErr, 4),
      apePct: apePct === null ? null : round(apePct, 2),
      cfe: round(cfe, 4),
      runningMad: round(runningMad, 4),
      trackingSignal: round(ts, 3),
      tsOutOfControl: outOfCtrl,
    };
  });

  if (count === 0) {
    return { error: 'Insufficient periods to generate any forecast error diagnostics.' };
  }

  const mad = round(cumAbs / count, 4);
  const mse = round(cumSq / count, 4);
  const rmse = round(Math.sqrt(cumSq / count), 4);
  const mape = apeCount > 0 ? round(apeSum / apeCount, 2) : null;
  const finalCfe = round(cfe, 4);
  const finalTrackingSignal = mad > 1e-9 ? round(cfe / mad, 3) : 0;

  return {
    rows: enriched,
    diagnostics: {
      evaluatedPeriods: count,
      cfe: finalCfe,
      mad,
      mse,
      rmse,
      mape,
      finalTrackingSignal,
      maxAbsTrackingSignal: round(maxAbsTS, 3),
      trackingThreshold: round(trackingThreshold, 2),
      inControl: outOfControlPeriods.length === 0,
      outOfControlPeriods,
    },
  };
}

export function solveTimeSeriesForecast({
  method = 'SES',
  periods = [],
  windowSize = 3,
  weights = [],
  alpha = 0.3,
  beta = 0.2,
  initialForecast = '',
  initialLevel = '',
  initialTrend = '',
  forecastHorizon = 1,
  useSeasonality = false,
  seasonLength = 4,
  trackingThreshold = 4,
}) {
  const m = String(method || 'SES').toUpperCase();
  const parsedRes = parsePeriods(periods);
  if (parsedRes.error) return { error: parsedRes.error };
  const data = parsedRes.periods;
  const n = data.length;

  const horizon = Math.max(1, Math.min(12, parseInt(forecastHorizon, 10) || 1));
  const tsLimit = Number(trackingThreshold);
  if (!Number.isFinite(tsLimit) || tsLimit <= 0) {
    return { error: 'Tracking Signal control limit must be positive (e.g., 4).' };
  }

  const methodTitles = {
    SMA: 'SIMPLE MOVING AVERAGE',
    WMA: 'WEIGHTED MOVING AVERAGE',
    SES: 'SINGLE EXPONENTIAL SMOOTHING',
    HOLT: "HOLT'S DOUBLE EXPONENTIAL SMOOTHING",
    LINEAR_REGRESSION: 'LINEAR REGRESSION TREND',
  };

  let rawRows;
  const futureForecasts = [];
  let modelParams;
  let formulaSummary;
  let seasonalIndexes = null;

  if (m === 'SMA') {
    const k = parseInt(windowSize, 10);
    if (!Number.isFinite(k) || k < 2 || k >= n) {
      return { error: `Moving average window k must be between 2 and ${n - 1} (number of periods minus 1).` };
    }
    rawRows = data.map((p, idx) => {
      if (idx < k) return { ...p, forecast: null };
      const sum = data.slice(idx - k, idx).reduce((acc, r) => acc + r.demand, 0);
      return { ...p, forecast: sum / k };
    });
    const nextVal = data.slice(n - k).reduce((acc, r) => acc + r.demand, 0) / k;
    for (let h = 1; h <= horizon; h++) {
      futureForecasts.push({
        period: `P${n + h}`,
        stepAhead: h,
        forecast: round(nextVal, 4),
      });
    }
    modelParams = { k };
    formulaSummary = `Fₜ = (1/${k}) · ∑ Aₜ₋ᵢ  (rolling ${k}-period mean)`;
  } else if (m === 'WMA') {
    const parsedW = (Array.isArray(weights) ? weights : []).map((w) => Number(w));
    if (parsedW.length < 2 || parsedW.length >= n) {
      return { error: `Please enter between 2 and ${n - 1} weights (most recent period first).` };
    }
    if (parsedW.some((w) => !Number.isFinite(w) || w < 0)) {
      return { error: 'All moving average weights must be non-negative numbers.' };
    }
    const wSum = parsedW.reduce((a, b) => a + b, 0);
    if (wSum <= 0) {
      return { error: 'Sum of moving average weights must be greater than zero.' };
    }
    const weightsNormalized = Math.abs(wSum - 1) > 1e-6;
    const normalizedWeights = parsedW.map((w) => round(w / wSum, 4));
    const exactNorm = parsedW.map((w) => w / wSum);
    const k = exactNorm.length;

    rawRows = data.map((p, idx) => {
      if (idx < k) return { ...p, forecast: null };
      let f = 0;
      for (let j = 0; j < k; j++) {
        f += exactNorm[j] * data[idx - 1 - j].demand;
      }
      return { ...p, forecast: f };
    });

    let nextVal = 0;
    for (let j = 0; j < k; j++) {
      nextVal += exactNorm[j] * data[n - 1 - j].demand;
    }
    for (let h = 1; h <= horizon; h++) {
      futureForecasts.push({
        period: `P${n + h}`,
        stepAhead: h,
        forecast: round(nextVal, 4),
      });
    }
    modelParams = { k, weights: normalizedWeights, weightsNormalized };
    formulaSummary = `Fₜ = ∑ wⱼ · Aₜ₋ⱼ  (most-recent weights [${normalizedWeights.join(', ')}])`;
  } else if (m === 'SES') {
    if (n < 2) return { error: 'Single Exponential Smoothing requires at least 2 periods.' };
    const a = Number(alpha);
    if (!Number.isFinite(a) || a <= 0 || a > 1) {
      return { error: 'Smoothing constant alpha (α) must satisfy 0 < α ≤ 1.' };
    }
    const hasInit = String(initialForecast ?? '').trim() !== '';
    const f1 = hasInit ? Number(initialForecast) : data[0].demand;
    if (!Number.isFinite(f1)) {
      return { error: 'Initial forecast F₁ must be a valid number.' };
    }

    let prevF = f1;
    rawRows = data.map((p, idx) => {
      const currF = idx === 0 ? f1 : a * data[idx - 1].demand + (1 - a) * prevF;
      prevF = currF;
      return { ...p, forecast: currF };
    });

    const nextVal = a * data[n - 1].demand + (1 - a) * prevF;
    for (let h = 1; h <= horizon; h++) {
      futureForecasts.push({
        period: `P${n + h}`,
        stepAhead: h,
        forecast: round(nextVal, 4),
      });
    }
    modelParams = { alpha: round(a, 4), initialForecast: round(f1, 4) };
    formulaSummary = `Fₜ₊₁ = ${round(a, 3)}·Aₜ + ${round(1 - a, 3)}·Fₜ`;
  } else if (m === 'HOLT') {
    if (n < 3) return { error: "Holt's Trend Exponential Smoothing requires at least 3 periods." };
    const a = Number(alpha);
    const b = Number(beta);
    if (!Number.isFinite(a) || a <= 0 || a > 1 || !Number.isFinite(b) || b <= 0 || b > 1) {
      return { error: 'Smoothing constants α and β must satisfy 0 < α ≤ 1 and 0 < β ≤ 1.' };
    }
    const l1 = String(initialLevel ?? '').trim() !== '' ? Number(initialLevel) : data[0].demand;
    const t1 = String(initialTrend ?? '').trim() !== '' ? Number(initialTrend) : data[1].demand - data[0].demand;
    if (!Number.isFinite(l1) || !Number.isFinite(t1)) {
      return { error: 'Initial Level L₁ and Initial Trend T₁ must be valid numbers.' };
    }

    let prevL = l1;
    let prevT = t1;
    rawRows = data.map((p, idx) => {
      if (idx === 0) {
        return { ...p, forecast: null, level: round(l1, 4), trend: round(t1, 4) };
      }
      const fit = prevL + prevT;
      const currL = a * p.demand + (1 - a) * fit;
      const currT = b * (currL - prevL) + (1 - b) * prevT;
      prevL = currL;
      prevT = currT;
      return { ...p, forecast: fit, level: round(currL, 4), trend: round(currT, 4) };
    });

    for (let h = 1; h <= horizon; h++) {
      futureForecasts.push({
        period: `P${n + h}`,
        stepAhead: h,
        forecast: round(prevL + h * prevT, 4),
      });
    }
    modelParams = {
      alpha: round(a, 4),
      beta: round(b, 4),
      initialLevel: round(l1, 4),
      initialTrend: round(t1, 4),
      finalLevel: round(prevL, 4),
      finalTrend: round(prevT, 4),
    };
    formulaSummary = `Lₜ = αAₜ + (1−α)(Lₜ₋₁ + Tₜ₋₁), Tₜ = β(Lₜ − Lₜ₋₁) + (1−β)Tₜ₋₁, FITₙ₊ₘ = Lₙ + mTₙ`;
  } else if (m === 'LINEAR_REGRESSION') {
    if (n < 3) return { error: 'Linear Regression Trend requires at least 3 historical periods.' };
    const tBar = (n + 1) / 2;
    const yBar = data.reduce((acc, r) => acc + r.demand, 0) / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const p of data) {
      const dt = p.t - tBar;
      const dy = p.demand - yBar;
      sxx += dt * dt;
      syy += dy * dy;
      sxy += dt * dy;
    }
    if (sxx <= 1e-12) return { error: 'Cannot fit regression line with identical period indices.' };
    const slope = sxy / sxx;
    const intercept = yBar - slope * tBar;
    const r = syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : 1;
    const rSquared = r * r;

    const L = parseInt(seasonLength, 10) || 4;
    if (useSeasonality) {
      if (L < 2 || L > n) {
        return { error: `Season length must be between 2 and ${n} when seasonal indexes are enabled.` };
      }
      const trendVals = data.map((p) => intercept + slope * p.t);
      if (trendVals.some((tv) => tv <= 1e-9)) {
        return { error: 'Multiplicative seasonal indexes require all trend line values Ŷₜ to be positive.' };
      }
      const buckets = Array.from({ length: L }, () => []);
      data.forEach((p, idx) => {
        buckets[idx % L].push(p.demand / trendVals[idx]);
      });
      const rawIdx = buckets.map((arr) => arr.reduce((a, b) => a + b, 0) / arr.length);
      const rawSum = rawIdx.reduce((a, b) => a + b, 0);
      if (Math.abs(rawSum) <= 1e-12) {
        return { error: 'Cannot normalize seasonal indexes because the sum of raw seasonal ratios is zero.' };
      }
      const exactIdx = rawIdx.map((v) => (v * L) / rawSum);
      seasonalIndexes = exactIdx.map((v, sIdx) => ({
        season: `Season ${sIdx + 1}`,
        rawRatio: round(rawIdx[sIdx], 4),
        index: round(v, 4),
      }));

      rawRows = data.map((p, idx) => {
        const trendOnly = intercept + slope * p.t;
        const sFactor = exactIdx[idx % L];
        return {
          ...p,
          trendValue: round(trendOnly, 4),
          seasonalIndex: round(sFactor, 4),
          forecast: trendOnly * sFactor,
        };
      });

      for (let h = 1; h <= horizon; h++) {
        const futureT = n + h;
        const trendVal = intercept + slope * futureT;
        const sFactor = exactIdx[(futureT - 1) % L];
        futureForecasts.push({
          period: `P${futureT}`,
          stepAhead: h,
          forecast: round(trendVal * sFactor, 4),
        });
      }
    } else {
      rawRows = data.map((p) => ({
        ...p,
        trendValue: round(intercept + slope * p.t, 4),
        forecast: intercept + slope * p.t,
      }));
      for (let h = 1; h <= horizon; h++) {
        const futureT = n + h;
        futureForecasts.push({
          period: `P${futureT}`,
          stepAhead: h,
          forecast: round(intercept + slope * futureT, 4),
        });
      }
    }

    modelParams = {
      intercept: round(intercept, 4),
      slope: round(slope, 4),
      correlationR: round(r, 4),
      rSquared: round(rSquared, 4),
      useSeasonality: Boolean(useSeasonality),
      seasonLength: useSeasonality ? L : null,
    };
    formulaSummary = useSeasonality
      ? `Ŷₜ = ${round(intercept, 3)} ${slope >= 0 ? '+' : '−'} ${round(Math.abs(slope), 3)}·t,  Fₜ = Ŷₜ · Sₛ (L=${L})`
      : `Ŷₜ = ${round(intercept, 3)} ${slope >= 0 ? '+' : '−'} ${round(Math.abs(slope), 3)}·t  (R² = ${round(rSquared * 100, 2)}%)`;
  } else {
    return { error: `Unsupported forecasting method "${method}".` };
  }

  const diagRes = computeDiagnostics(rawRows, tsLimit);
  if (diagRes.error) return { error: diagRes.error };

  const primaryNext = futureForecasts[0]?.forecast ?? 0;

  return {
    mode: 'FORECASTING',
    method: m,
    methodLabel: methodTitles[m],
    formulaSummary,
    modelParams,
    seasonalIndexes,
    rows: diagRes.rows,
    diagnostics: diagRes.diagnostics,
    futureForecasts,
    nextForecast: primaryNext,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: HISTORICAL DEMAND & MODEL PARAMETERS',
        description: `${methodTitles[m]} · ${n} periods · Tracking Signal limit ±${tsLimit}`,
        periods: data,
        modelParams,
        methodLabel: methodTitles[m],
      },
      {
        type: 'FORECAST_TABLE',
        title: 'STEP 2: PERIOD FORECAST GENERATION',
        description: formulaSummary,
        rows: diagRes.rows,
        method: m,
        seasonalIndexes,
      },
      {
        type: 'ERROR_DIAGNOSTICS',
        title: 'STEP 3: ERROR & BIAS DIAGNOSTICS',
        description: `MAD = ${diagRes.diagnostics.mad}, RMSE = ${diagRes.diagnostics.rmse}, Final Tracking Signal = ${diagRes.diagnostics.finalTrackingSignal}`,
        rows: diagRes.rows,
        diagnostics: diagRes.diagnostics,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 4: FORECAST OUTLOOK & DIAGNOSTIC SUMMARY',
        description: `Next forecast (${futureForecasts[0].period}) = ${primaryNext}`,
        nextForecast: primaryNext,
        futureForecasts,
        diagnostics: diagRes.diagnostics,
        modelParams,
        method: m,
        methodLabel: methodTitles[m],
      },
    ],
  };
}

/* ── Aggregate Production Planning (Chase, Level, Mixed) ── */
function simulateStrategy({
  name,
  key,
  periods,
  initialWorkers,
  unitsPerWorker,
  initialInventory,
  regularCostPerUnit,
  overtimeCostPerUnit,
  subcontractCostPerUnit,
  overtimeCapacityPerPeriod,
  subcontractCapacityPerPeriod,
  hiringCostPerWorker,
  firingCostPerWorker,
  holdingCostPerUnit,
  backorderCostPerUnit,
  constantWorkers = null,
}) {
  let prevWorkers = initialWorkers;
  let netInventory = initialInventory; // positive = inventory, negative = backorder
  const periodRows = [];
  const totals = {
    regularCost: 0,
    overtimeCost: 0,
    subcontractCost: 0,
    hireCost: 0,
    fireCost: 0,
    holdingCost: 0,
    backorderCost: 0,
    totalCost: 0,
  };

  for (let idx = 0; idx < periods.length; idx++) {
    const p = periods[idx];
    const d = p.demand;
    const begInv = netInventory;

    let workers = prevWorkers;
    if (key === 'CHASE') {
      const neededProd = Math.max(0, d - begInv);
      workers = neededProd > 0 ? Math.ceil(neededProd / unitsPerWorker) : 0;
    } else if (idx === 0 && constantWorkers !== null) {
      workers = constantWorkers;
    }

    const hired = Math.max(0, workers - prevWorkers);
    const fired = Math.max(0, prevWorkers - workers);
    const regularUnits = workers * unitsPerWorker;

    let overtimeUnits = 0;
    let subcontractUnits = 0;

    if (key === 'MIXED') {
      const projectedBalance = begInv + regularUnits - d;
      if (projectedBalance < 0) {
        let shortfall = -projectedBalance;
        overtimeUnits = Math.min(shortfall, overtimeCapacityPerPeriod);
        shortfall -= overtimeUnits;
        subcontractUnits = Math.min(shortfall, subcontractCapacityPerPeriod);
      }
    }

    const totalSupply = begInv + regularUnits + overtimeUnits + subcontractUnits;
    const nextNet = totalSupply - d;
    const endInventory = Math.max(0, nextNet);
    const backorder = Math.max(0, -nextNet);

    const regularCost = regularUnits * regularCostPerUnit;
    const overtimeCost = overtimeUnits * overtimeCostPerUnit;
    const subcontractCost = subcontractUnits * subcontractCostPerUnit;
    const hireCost = hired * hiringCostPerWorker;
    const fireCost = fired * firingCostPerWorker;
    const holdingCost = endInventory * holdingCostPerUnit;
    const backorderCost = backorder * backorderCostPerUnit;
    const periodCost =
      regularCost + overtimeCost + subcontractCost + hireCost + fireCost + holdingCost + backorderCost;

    totals.regularCost += regularCost;
    totals.overtimeCost += overtimeCost;
    totals.subcontractCost += subcontractCost;
    totals.hireCost += hireCost;
    totals.fireCost += fireCost;
    totals.holdingCost += holdingCost;
    totals.backorderCost += backorderCost;
    totals.totalCost += periodCost;

    periodRows.push({
      period: p.period,
      demand: round(d, 2),
      workers,
      hired,
      fired,
      regularUnits: round(regularUnits, 2),
      overtimeUnits: round(overtimeUnits, 2),
      subcontractUnits: round(subcontractUnits, 2),
      endInventory: round(endInventory, 2),
      backorder: round(backorder, 2),
      periodCost: round(periodCost, 2),
    });

    prevWorkers = workers;
    netInventory = nextNet;
  }

  Object.keys(totals).forEach((k) => {
    totals[k] = round(totals[k], 2);
  });

  return {
    key,
    name,
    rows: periodRows,
    totals,
    totalCost: totals.totalCost,
  };
}

export function solveAggregatePlanning({
  periods = [],
  initialWorkers = 10,
  unitsPerWorker = 100,
  initialInventory = 0,
  regularCostPerUnit = 20,
  overtimeCostPerUnit = 30,
  subcontractCostPerUnit = 38,
  overtimeCapacityPerPeriod = 300,
  subcontractCapacityPerPeriod = 400,
  hiringCostPerWorker = 500,
  firingCostPerWorker = 700,
  holdingCostPerUnit = 4,
  backorderCostPerUnit = 12,
  mixedBaseWorkers = '',
}) {
  const parsedRes = parsePeriods(periods);
  if (parsedRes.error) return { error: parsedRes.error };
  const data = parsedRes.periods;
  if (data.length < 2) {
    return { error: 'Aggregate Production Planning requires at least 2 planning periods.' };
  }
  if (data.some((p) => p.demand < 0)) {
    return { error: 'Period demand values cannot be negative.' };
  }

  const w0 = parseInt(initialWorkers, 10);
  const upw = Number(unitsPerWorker);
  const inv0 = Number(initialInventory);
  const cReg = Number(regularCostPerUnit);
  const cOt = Number(overtimeCostPerUnit);
  const cSub = Number(subcontractCostPerUnit);
  const capOt = Number(overtimeCapacityPerPeriod);
  const capSub = Number(subcontractCapacityPerPeriod);
  const cHire = Number(hiringCostPerWorker);
  const cFire = Number(firingCostPerWorker);
  const cHold = Number(holdingCostPerUnit);
  const cBack = Number(backorderCostPerUnit);

  if (
    !Number.isFinite(w0) ||
    w0 < 0 ||
    !Number.isFinite(upw) ||
    upw <= 0 ||
    !Number.isFinite(inv0) ||
    inv0 < 0
  ) {
    return { error: 'Initial workforce (≥ 0), units per worker (> 0), and initial inventory (≥ 0) must be valid numbers.' };
  }
  if ([cReg, cOt, cSub, capOt, capSub, cHire, cFire, cHold, cBack].some((v) => !Number.isFinite(v) || v < 0)) {
    return { error: 'All capacities and unit costs must be valid non-negative numbers.' };
  }

  const totalDemand = data.reduce((acc, p) => acc + p.demand, 0);
  const minDemand = Math.min(...data.map((p) => p.demand));
  const netRequired = Math.max(0, totalDemand - inv0);
  const levelWorkers = netRequired > 0 ? Math.ceil(netRequired / (data.length * upw)) : 0;

  const hasCustomMixed = String(mixedBaseWorkers ?? '').trim() !== '';
  const mixedWorkers = hasCustomMixed
    ? Math.max(0, parseInt(mixedBaseWorkers, 10) || 0)
    : Math.max(1, Math.floor(minDemand / upw));

  const common = {
    periods: data,
    initialWorkers: w0,
    unitsPerWorker: upw,
    initialInventory: inv0,
    regularCostPerUnit: cReg,
    overtimeCostPerUnit: cOt,
    subcontractCostPerUnit: cSub,
    overtimeCapacityPerPeriod: capOt,
    subcontractCapacityPerPeriod: capSub,
    hiringCostPerWorker: cHire,
    firingCostPerWorker: cFire,
    holdingCostPerUnit: cHold,
    backorderCostPerUnit: cBack,
  };

  const chase = simulateStrategy({ ...common, key: 'CHASE', name: 'CHASE STRATEGY (WORKFORCE ADJUSTMENT)' });
  const level = simulateStrategy({
    ...common,
    key: 'LEVEL',
    name: `LEVEL STRATEGY (${levelWorkers} CONSTANT WORKERS)`,
    constantWorkers: levelWorkers,
  });
  const mixed = simulateStrategy({
    ...common,
    key: 'MIXED',
    name: `MIXED STRATEGY (${mixedWorkers} BASE WORKERS + OVERTIME / SUBCONTRACT)`,
    constantWorkers: mixedWorkers,
  });

  const strategies = [chase, level, mixed];
  const ranked = [...strategies].sort((a, b) => a.totalCost - b.totalCost);
  const bestStrategy = ranked[0];
  const worstStrategy = ranked[ranked.length - 1];
  const savingsVsWorst = round(worstStrategy.totalCost - bestStrategy.totalCost, 2);

  return {
    mode: 'AGGREGATE_PLANNING',
    method: 'AGGREGATE_PLANNING',
    totalDemand: round(totalDemand, 2),
    levelWorkers,
    mixedWorkers,
    strategies,
    bestStrategy,
    savingsVsWorst,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: DEMAND SCHEDULE & PLANNING COST PARAMETERS',
        description: `${data.length} periods · Total Demand = ${round(totalDemand, 2)} · Initial Workforce = ${w0} · Output/Worker = ${upw}`,
        periods: data,
        params: {
          initialWorkers: w0,
          unitsPerWorker: upw,
          initialInventory: inv0,
          regularCostPerUnit: cReg,
          overtimeCostPerUnit: cOt,
          subcontractCostPerUnit: cSub,
          overtimeCapacityPerPeriod: capOt,
          subcontractCapacityPerPeriod: capSub,
          hiringCostPerWorker: cHire,
          firingCostPerWorker: cFire,
          holdingCostPerUnit: cHold,
          backorderCostPerUnit: cBack,
        },
      },
      {
        type: 'AGGREGATE_STRATEGY_TABLE',
        title: 'STEP 2: CHASE STRATEGY PLAN (ADJUST WORKFORCE TO DEMAND)',
        description: `Total Cost = ${chase.totalCost}`,
        strategy: chase,
      },
      {
        type: 'AGGREGATE_STRATEGY_TABLE',
        title: 'STEP 3: LEVEL STRATEGY PLAN (CONSTANT WORKFORCE + INVENTORY / BACKORDER)',
        description: `Constant Workforce = ${levelWorkers} workers · Total Cost = ${level.totalCost}`,
        strategy: level,
      },
      {
        type: 'AGGREGATE_STRATEGY_TABLE',
        title: 'STEP 4: MIXED STRATEGY PLAN (BASE WORKFORCE + OVERTIME / SUBCONTRACT)',
        description: `Base Workforce = ${mixedWorkers} workers · Total Cost = ${mixed.totalCost}`,
        strategy: mixed,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 5: AGGREGATE STRATEGY COST COMPARISON & RECOMMENDATION',
        description: `Optimal Plan: ${bestStrategy.name} at Total Cost = ${bestStrategy.totalCost}`,
        strategies,
        bestStrategy,
        savingsVsWorst,
        totalDemand: round(totalDemand, 2),
      },
    ],
  };
}
