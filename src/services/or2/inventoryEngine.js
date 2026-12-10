/**
 * Inventory Control Engine (OR II)
 * Supports:
 * 1. EOQ (Classic Economic Order Quantity + Deterministic ROP)
 * 2. EPQ (Economic Production Quantity / Finite Production Rate)
 * 3. QUANTITY_DISCOUNT (All-Units Quantity Discount Price Breaks)
 * 4. ROP (Stochastic Reorder Point & Safety Stock under Demand / Lead-Time Uncertainty)
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

export function solveEOQ({
  demand,
  setupCost,
  holdingCost,
  unitCost = 0,
  workingDays = 250,
  leadTime = 0,
}) {
  const D = Number(demand);
  const K = Number(setupCost);
  const h = Number(holdingCost);
  const c = Number(unitCost) || 0;
  const days = Number(workingDays) || 250;
  const L = Number(leadTime) || 0;

  if (!Number.isFinite(D) || D <= 0) return { error: 'Annual demand (D) must be > 0.' };
  if (!Number.isFinite(K) || K <= 0) return { error: 'Ordering / setup cost (K) must be > 0.' };
  if (!Number.isFinite(h) || h <= 0) return { error: 'Annual holding cost per unit (h) must be > 0.' };
  if (c < 0 || days <= 0 || L < 0) return { error: 'Unit cost, working days, and lead time must be valid non-negative numbers (working days > 0).' };

  const qStar = Math.sqrt((2 * D * K) / h);
  const ordersPerYear = D / qStar;
  const cycleDays = days / ordersPerYear;
  const orderingCost = (D / qStar) * K;
  const holdingTotalCost = (qStar / 2) * h;
  const purchaseCost = D * c;
  const totalCost = orderingCost + holdingTotalCost + purchaseCost;
  const dailyDemand = D / days;
  const rop = dailyDemand * L;

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'EOQ Model Parameters',
      description: `D = ${D}, K = ${K}, h = ${h}, Unit Cost c = ${c}, Working Days = ${days}, Lead Time L = ${L}`,
      method: 'EOQ',
      D, K, h, c, days, L,
    },
    {
      stepIndex: 2,
      type: 'EOQ_DERIVATION',
      title: 'Optimal Order Quantity Q* & Cycle Metrics',
      description: 'Q* = √(2DK / h) · BALANCING ORDERING AND HOLDING COSTS',
      qStar: round(qStar, 4),
      ordersPerYear: round(ordersPerYear, 4),
      cycleDays: round(cycleDays, 4),
      dailyDemand: round(dailyDemand, 4),
      rop: round(rop, 4),
      orderingCost: round(orderingCost, 4),
      holdingTotalCost: round(holdingTotalCost, 4),
      purchaseCost: round(purchaseCost, 4),
      totalRelevantCost: round(orderingCost + holdingTotalCost, 4),
      totalCost: round(totalCost, 4),
    },
  ];

  const summary = {
    method: 'EOQ',
    qStar: round(qStar, 4),
    ordersPerYear: round(ordersPerYear, 4),
    cycleDays: round(cycleDays, 4),
    rop: round(rop, 4),
    orderingCost: round(orderingCost, 4),
    holdingTotalCost: round(holdingTotalCost, 4),
    purchaseCost: round(purchaseCost, 4),
    totalRelevantCost: round(orderingCost + holdingTotalCost, 4),
    totalCost: round(totalCost, 4),
  };

  steps.push({
    stepIndex: 3,
    type: 'FINAL_ANSWER',
    title: 'Final EOQ Policy Summary',
    description: 'OPTIMAL INVENTORY ORDERING POLICY',
    ...summary,
  });

  return { ...summary, steps };
}

export function solveEPQ({
  demand,
  setupCost,
  holdingCost,
  productionRate,
  unitCost = 0,
  workingDays = 250,
}) {
  const D = Number(demand);
  const K = Number(setupCost);
  const h = Number(holdingCost);
  const P = Number(productionRate);
  const c = Number(unitCost) || 0;
  const days = Number(workingDays) || 250;

  if (!Number.isFinite(D) || D <= 0) return { error: 'Annual demand (D) must be > 0.' };
  if (!Number.isFinite(P) || P <= D) {
    return { error: `Annual production rate (P = ${P}) must be strictly greater than demand rate (D = ${D}).` };
  }
  if (!Number.isFinite(K) || K <= 0 || !Number.isFinite(h) || h <= 0) {
    return { error: 'Setup cost (K) and holding cost (h) must be > 0.' };
  }

  const ratio = 1 - D / P;
  const qStar = Math.sqrt((2 * D * K) / (h * ratio));
  const maxInventory = qStar * ratio;
  const runsPerYear = D / qStar;
  const runDays = (qStar / P) * days;
  const cycleDays = (qStar / D) * days;
  const setupTotalCost = (D / qStar) * K;
  const holdingTotalCost = (maxInventory / 2) * h;
  const purchaseCost = D * c;
  const totalCost = setupTotalCost + holdingTotalCost + purchaseCost;

  const summary = {
    method: 'EPQ',
    qStar: round(qStar, 4),
    maxInventory: round(maxInventory, 4),
    runsPerYear: round(runsPerYear, 4),
    runDays: round(runDays, 4),
    cycleDays: round(cycleDays, 4),
    setupTotalCost: round(setupTotalCost, 4),
    holdingTotalCost: round(holdingTotalCost, 4),
    purchaseCost: round(purchaseCost, 4),
    totalRelevantCost: round(setupTotalCost + holdingTotalCost, 4),
    totalCost: round(totalCost, 4),
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'EPQ Production Model Parameters',
      description: `D = ${D}, P = ${P}, K = ${K}, h = ${h}, Unit Cost c = ${c}, Working Days = ${days}`,
      method: 'EPQ',
      D, P, K, h, c, days,
    },
    {
      stepIndex: 2,
      type: 'EPQ_DERIVATION',
      title: 'Optimal Production Batch Size Q* & Maximum Inventory',
      description: 'Q* = √(2DK / [h(1 - D/P)]) · I_max = Q*(1 - D/P)',
      ...summary,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final EPQ Production Policy',
      description: 'OPTIMAL PRODUCTION LOT-SIZE SUMMARY',
      ...summary,
    },
  ];

  return { ...summary, steps };
}

export function solveQuantityDiscount({
  demand,
  setupCost,
  holdingRatePercent = 20,
  tiers = [],
}) {
  const D = Number(demand);
  const K = Number(setupCost);
  const I = Number(holdingRatePercent) / 100;

  if (!Number.isFinite(D) || D <= 0 || !Number.isFinite(K) || K <= 0 || !Number.isFinite(I) || I <= 0) {
    return { error: 'Demand (D), Ordering Cost (K), and Carrying Rate (I%) must all be positive.' };
  }
  if (!Array.isArray(tiers) || tiers.length === 0) {
    return { error: 'Define at least one quantity discount price tier.' };
  }

  const parsedTiers = tiers
    .map((t, idx) => ({
      tier: idx + 1,
      minQty: Math.max(1, Number(t.minQty) || 1),
      maxQty: t.maxQty === '' || t.maxQty === null || t.maxQty === undefined ? Infinity : Number(t.maxQty),
      unitPrice: Number(t.unitPrice),
    }))
    .sort((a, b) => a.minQty - b.minQty);

  for (const t of parsedTiers) {
    if (!Number.isFinite(t.unitPrice) || t.unitPrice <= 0) {
      return { error: `Tier ${t.tier} must have a positive unit price.` };
    }
    if (t.maxQty < t.minQty) {
      return { error: `Tier ${t.tier} max quantity cannot be less than min quantity.` };
    }
  }

  const evaluations = parsedTiers.map((t) => {
    const h = t.unitPrice * I;
    const rawEOQ = Math.sqrt((2 * D * K) / h);
    let feasible = rawEOQ >= t.minQty && rawEOQ <= t.maxQty;
    let adjustedQ = rawEOQ;
    let status = 'FEASIBLE EOQ';

    if (rawEOQ < t.minQty) {
      adjustedQ = t.minQty;
      status = `CLAMPED UP TO MIN (${t.minQty})`;
    } else if (rawEOQ > t.maxQty) {
      adjustedQ = t.maxQty;
      status = `ABOVE RANGE (CLAMPED TO ${t.maxQty})`;
    }

    const purchaseCost = D * t.unitPrice;
    const orderingCost = (D / adjustedQ) * K;
    const holdingCost = (adjustedQ / 2) * h;
    const totalCost = purchaseCost + orderingCost + holdingCost;

    return {
      ...t,
      maxQtyLabel: Number.isFinite(t.maxQty) ? t.maxQty : '∞',
      h: round(h, 4),
      rawEOQ: round(rawEOQ, 4),
      adjustedQ: round(adjustedQ, 4),
      feasible,
      status,
      purchaseCost: round(purchaseCost, 2),
      orderingCost: round(orderingCost, 2),
      holdingCost: round(holdingCost, 2),
      totalCost: round(totalCost, 2),
    };
  });

  const best = evaluations.reduce((minRow, cur) =>
    cur.totalCost < minRow.totalCost ? cur : minRow
  );

  const summary = {
    method: 'QUANTITY_DISCOUNT',
    qStar: best.adjustedQ,
    optimalTier: best.tier,
    unitPrice: best.unitPrice,
    totalCost: best.totalCost,
    evaluations,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'All-Units Quantity Discount Schedule',
      description: `D = ${D}, K = ${K}, HOLDING RATE I = ${holdingRatePercent}%`,
      method: 'QUANTITY_DISCOUNT',
      D, K, holdingRatePercent,
      tiers: evaluations,
    },
    {
      stepIndex: 2,
      type: 'DISCOUNT_EVALUATION',
      title: 'Tier-by-Tier EOQ Feasibility & Total Cost Comparison',
      description: 'COMPUTE EOQ_k = √(2DK / I·c_k), ADJUST IF BELOW MINIMUM, AND COMPARE TC(Q_k)',
      evaluations,
      optimalTier: best.tier,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Discount Tier & Order Quantity',
      description: 'GLOBAL MINIMUM TOTAL ANNUAL COST POLICY',
      ...summary,
    },
  ];

  return { ...summary, steps };
}

export function solveReorderPoint({
  avgDailyDemand,
  demandStdDev = 0,
  leadTimeDays,
  leadTimeStdDev = 0,
  serviceLevelZ = 1.645,
}) {
  const dBar = Number(avgDailyDemand);
  const sd = Number(demandStdDev) || 0;
  const L = Number(leadTimeDays);
  const sL = Number(leadTimeStdDev) || 0;
  const z = Number(serviceLevelZ);

  if (!Number.isFinite(dBar) || dBar <= 0 || !Number.isFinite(L) || L <= 0) {
    return { error: 'Average daily demand (d̄) and lead time (L) must be positive.' };
  }
  if (sd < 0 || sL < 0 || !Number.isFinite(z) || z < 0) {
    return { error: 'Standard deviations and service-level z-score must be non-negative.' };
  }

  const meanLeadDemand = dBar * L;
  const sigmaL = Math.sqrt(L * sd * sd + dBar * dBar * sL * sL);
  const safetyStock = z * sigmaL;
  const rop = meanLeadDemand + safetyStock;

  const summary = {
    method: 'ROP',
    meanLeadDemand: round(meanLeadDemand, 4),
    sigmaL: round(sigmaL, 4),
    safetyStock: round(safetyStock, 4),
    rop: round(rop, 4),
    serviceLevelZ: z,
  };

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Stochastic Demand & Lead-Time Parameters',
      description: `d̄ = ${dBar}, σ_d = ${sd}, L̄ = ${L}, σ_L = ${sL}, z = ${z}`,
      method: 'ROP',
      dBar, sd, L, sL, z,
    },
    {
      stepIndex: 2,
      type: 'ROP_DERIVATION',
      title: 'Lead-Time Demand Std Dev, Safety Stock & ROP',
      description: 'σ_DLT = √(L·σ_d² + d̄²·σ_L²) · SS = z·σ_DLT · ROP = d̄·L + SS',
      ...summary,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Final Reorder Point & Safety Stock',
      description: 'STOCHASTIC REORDER POLICY',
      ...summary,
    },
  ];

  return { ...summary, steps };
}
