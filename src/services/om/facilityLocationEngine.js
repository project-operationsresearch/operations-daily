/**
 * Facility Location Engine (OM)
 * 1. CENTER_OF_GRAVITY: Weighted Euclidean centroid (x*, y*)
 * 2. RECTILINEAR_MEDIAN: Optimal L1 weighted median coordinates (x*, y*)
 * 3. BREAK_EVEN: Locational Break-Even crossover volumes & optimal site ranges
 * 4. FACTOR_RATING: Weighted multi-factor site scoring & ranking
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

export function solveCenterOfGravity({ points = [] }) {
  if (!Array.isArray(points) || points.length < 2) {
    return { error: 'Center of Gravity requires at least 2 source/demand locations.' };
  }
  const clean = [];
  let sumW = 0;
  let sumWX = 0;
  let sumWY = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const name = String(pt.name || `L${i + 1}`).trim().toUpperCase();
    const x = Number(pt.x);
    const y = Number(pt.y);
    const w = Number(pt.weight);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return { error: `Location "${name}" must have valid numeric coordinates (x, y).` };
    }
    if (!Number.isFinite(w) || w <= 0) {
      return { error: `Location "${name}" weight/volume must be > 0.` };
    }
    clean.push({ name, x, y, weight: w, wx: round(w * x), wy: round(w * y) });
    sumW += w;
    sumWX += w * x;
    sumWY += w * y;
  }

  const optimalX = round(sumWX / sumW);
  const optimalY = round(sumWY / sumW);

  const distances = clean.map((pt) => {
    const d = Math.hypot(pt.x - optimalX, pt.y - optimalY);
    const wd = pt.weight * d;
    return { ...pt, distance: round(d), weightedDistance: round(wd) };
  });
  const totalWeightedDistance = round(distances.reduce((acc, d) => acc + d.weightedDistance, 0));

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Weighted Location Coordinates',
      description: `CENTER OF GRAVITY METHOD · ${clean.length} LOCATIONS`,
      points: clean,
      sumW: round(sumW),
      sumWX: round(sumWX),
      sumWY: round(sumWY),
    },
    {
      stepIndex: 2,
      type: 'CENTROID_CALC',
      title: 'Weighted Centroid Formula & Distance Verification',
      description: `x* = ∑(wᵢxᵢ)/∑wᵢ = ${optimalX} · y* = ∑(wᵢyᵢ)/∑wᵢ = ${optimalY}`,
      optimalX,
      optimalY,
      sumW: round(sumW),
      sumWX: round(sumWX),
      sumWY: round(sumWY),
      distances,
      totalWeightedDistance,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Center of Gravity Coordinates',
      description: `(x*, y*) = (${optimalX}, ${optimalY}) · TOTAL WEIGHTED DISTANCE = ${totalWeightedDistance}`,
      method: 'CENTER_OF_GRAVITY',
      optimalX,
      optimalY,
      totalWeightedDistance,
      distances,
    },
  ];

  return {
    method: 'CENTER_OF_GRAVITY',
    optimalX,
    optimalY,
    totalWeightedDistance,
    distances,
    steps,
  };
}

export function solveRectilinearMedian({ points = [] }) {
  if (!Array.isArray(points) || points.length < 2) {
    return { error: 'Rectilinear Median requires at least 2 locations.' };
  }
  const clean = [];
  let totalWeight = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const name = String(pt.name || `L${i + 1}`).trim().toUpperCase();
    const x = Number(pt.x);
    const y = Number(pt.y);
    const w = Number(pt.weight);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || w <= 0) {
      return { error: `Location "${name}" requires valid coordinates and positive weight (> 0).` };
    }
    clean.push({ name, x, y, weight: w });
    totalWeight += w;
  }

  const halfWeight = totalWeight / 2;

  const findWeightedMedian = (coordKey) => {
    const sorted = [...clean].sort((a, b) => a[coordKey] - b[coordKey]);
    let cum = 0;
    const rows = sorted.map((item) => {
      cum = round(cum + item.weight);
      return { name: item.name, coord: item[coordKey], weight: item.weight, cumWeight: cum };
    });
    const idx = rows.findIndex((r) => r.cumWeight >= halfWeight - 1e-9);
    const medianVal = rows[idx].coord;
    let range = `[${medianVal}, ${medianVal}]`;
    if (Math.abs(rows[idx].cumWeight - halfWeight) <= 1e-7 && idx + 1 < rows.length) {
      range = `[${rows[idx].coord}, ${rows[idx + 1].coord}]`;
    }
    return { rows, medianVal, range };
  };

  const xMed = findWeightedMedian('x');
  const yMed = findWeightedMedian('y');
  const optimalX = xMed.medianVal;
  const optimalY = yMed.medianVal;

  const distances = clean.map((pt) => {
    const d = Math.abs(pt.x - optimalX) + Math.abs(pt.y - optimalY);
    return { ...pt, distance: round(d), weightedDistance: round(pt.weight * d) };
  });
  const totalWeightedDistance = round(distances.reduce((acc, d) => acc + d.weightedDistance, 0));

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Rectilinear (L₁) Facility Coordinates & Weights',
      description: `TOTAL WEIGHT W = ${round(totalWeight)} · MEDIAN THRESHOLD W/2 = ${round(halfWeight)}`,
      points: clean,
      totalWeight: round(totalWeight),
      halfWeight: round(halfWeight),
    },
    {
      stepIndex: 2,
      type: 'MEDIAN_TABLES',
      title: 'Cumulative Weight Median Search (X & Y)',
      description: `FIRST CUMULATIVE WEIGHT ≥ ${round(halfWeight)} GIVES x* = ${optimalX}, y* = ${optimalY}`,
      xRows: xMed.rows,
      yRows: yMed.rows,
      xRange: xMed.range,
      yRange: yMed.range,
      optimalX,
      optimalY,
      halfWeight: round(halfWeight),
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Rectilinear (L₁) Median Location',
      description: `(x*, y*) = (${optimalX}, ${optimalY}) · TOTAL WEIGHTED L₁ DISTANCE = ${totalWeightedDistance}`,
      method: 'RECTILINEAR_MEDIAN',
      optimalX,
      optimalY,
      xRange: xMed.range,
      yRange: yMed.range,
      totalWeightedDistance,
      distances,
    },
  ];

  return {
    method: 'RECTILINEAR_MEDIAN',
    optimalX,
    optimalY,
    xRange: xMed.range,
    yRange: yMed.range,
    totalWeightedDistance,
    distances,
    steps,
  };
}

export function solveLocationalBreakEven({ sites = [], targetVolume = '' }) {
  if (!Array.isArray(sites) || sites.length < 2) {
    return { error: 'Locational Break-Even requires at least 2 candidate sites.' };
  }
  const clean = [];
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    const name = String(s.site || `Site ${i + 1}`).trim().toUpperCase();
    const fc = Number(s.fixedCost);
    const vc = Number(s.variableCost);
    if (!Number.isFinite(fc) || fc < 0 || !Number.isFinite(vc) || vc < 0) {
      return { error: `Site "${name}" requires non-negative Fixed Cost and Variable Cost.` };
    }
    clean.push({ site: name, fixedCost: fc, variableCost: vc });
  }

  const crossoverPoints = [];
  const cuts = new Set([0]);
  for (let i = 0; i < clean.length; i++) {
    for (let j = i + 1; j < clean.length; j++) {
      const a = clean[i];
      const b = clean[j];
      if (Math.abs(a.variableCost - b.variableCost) <= 1e-9) continue;
      const q = (b.fixedCost - a.fixedCost) / (a.variableCost - b.variableCost);
      if (q > 1e-6) {
        const qRound = round(q, 4);
        const costAtQ = round(a.fixedCost + a.variableCost * qRound, 2);
        crossoverPoints.push({
          pair: `${a.site} vs ${b.site}`,
          volume: qRound,
          totalCost: costAtQ,
        });
        cuts.add(qRound);
      }
    }
  }
  crossoverPoints.sort((a, b) => a.volume - b.volume);

  const sortedCuts = Array.from(cuts).sort((a, b) => a - b);
  const rawRanges = [];
  for (let k = 0; k < sortedCuts.length; k++) {
    const start = sortedCuts[k];
    const end = k + 1 < sortedCuts.length ? sortedCuts[k + 1] : Infinity;
    const probe = Number.isFinite(end) ? (start + end) / 2 : start + 1000;
    let bestSite = clean[0].site;
    let bestCost = Infinity;
    clean.forEach((s) => {
      const tc = s.fixedCost + s.variableCost * probe;
      if (tc < bestCost - 1e-7) {
        bestCost = tc;
        bestSite = s.site;
      }
    });
    if (rawRanges.length > 0 && rawRanges[rawRanges.length - 1].bestSite === bestSite) {
      rawRanges[rawRanges.length - 1].to = end;
      rawRanges[rawRanges.length - 1].toLabel = Number.isFinite(end) ? end : '∞';
    } else {
      rawRanges.push({
        from: start,
        to: end,
        toLabel: Number.isFinite(end) ? end : '∞',
        bestSite,
      });
    }
  }

  let targetEval = null;
  const hasTarget = String(targetVolume ?? '').trim() !== '';
  if (hasTarget) {
    const qVal = Number(targetVolume);
    if (!Number.isFinite(qVal) || qVal < 0) {
      return { error: 'Target volume Q must be a non-negative number.' };
    }
    const rows = clean
      .map((s) => ({ site: s.site, totalCost: round(s.fixedCost + s.variableCost * qVal, 2) }))
      .sort((a, b) => a.totalCost - b.totalCost);
    targetEval = {
      volume: qVal,
      bestSite: rows[0].site,
      bestCost: rows[0].totalCost,
      rows,
    };
  }

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Candidate Site Cost Functions (TC = FC + VC·Q)',
      description: `${clean.length} CANDIDATE SITES`,
      sites: clean,
      targetVolume: hasTarget ? Number(targetVolume) : null,
    },
    {
      stepIndex: 2,
      type: 'CROSSOVER_ANALYSIS',
      title: 'Pairwise Crossover Points & Lower-Envelope Ranges',
      description: 'SOLVE FC₁ + VC₁·Q = FC₂ + VC₂·Q FOR VOLUME DOMINANCE INTERVALS',
      crossoverPoints,
      volumeRanges: rawRanges,
      targetEval,
    },
    {
      stepIndex: 3,
      type: 'FINAL_ANSWER',
      title: 'Optimal Site Volume Recommendations',
      description: targetEval
        ? `AT Q = ${targetEval.volume}: SELECT ${targetEval.bestSite} (TC = ${targetEval.bestCost})`
        : `${rawRanges.length} DOMINANT VOLUME INTERVAL(S) IDENTIFIED`,
      method: 'BREAK_EVEN',
      crossoverPoints,
      volumeRanges: rawRanges,
      targetEval,
    },
  ];

  return {
    method: 'BREAK_EVEN',
    crossoverPoints,
    volumeRanges: rawRanges,
    targetEval,
    steps,
  };
}

export function solveFactorRating({ factors = [], sites = [] }) {
  if (!Array.isArray(factors) || factors.length < 2 || !Array.isArray(sites) || sites.length < 2) {
    return { error: 'Factor Rating requires at least 2 factors and 2 candidate sites.' };
  }

  const cleanFactors = [];
  let sumW = 0;
  for (let i = 0; i < factors.length; i++) {
    const f = factors[i];
    const name = String(f.factor || `Factor ${i + 1}`).trim().toUpperCase();
    const w = Number(f.weight);
    if (!Number.isFinite(w) || w <= 0) {
      return { error: `Factor "${name}" weight must be > 0.` };
    }
    cleanFactors.push({ factor: name, rawWeight: w });
    sumW += w;
  }
  const normFactors = cleanFactors.map((f) => ({
    ...f,
    weight: round(f.rawWeight / sumW, 6),
  }));

  const siteScores = [];
  for (let sIdx = 0; sIdx < sites.length; sIdx++) {
    const s = sites[sIdx];
    const name = String(s.site || `Site ${sIdx + 1}`).trim().toUpperCase();
    const ratings = Array.from({ length: normFactors.length }, (_, fIdx) => Number(s.ratings?.[fIdx]));
    if (ratings.some((r) => !Number.isFinite(r) || r < 0)) {
      return { error: `Site "${name}" requires valid non-negative factor ratings.` };
    }
    const weightedRatings = ratings.map((r, fIdx) => round(r * normFactors[fIdx].weight, 4));
    const totalScore = round(weightedRatings.reduce((acc, v) => acc + v, 0), 4);
    siteScores.push({ site: name, ratings, weightedRatings, totalScore });
  }

  const rankedSites = [...siteScores]
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((s, idx) => ({ ...s, rank: idx + 1 }));

  const bestSite = rankedSites[0];

  const steps = [
    {
      stepIndex: 1,
      type: 'GIVEN',
      title: 'Normalized Factor Weights & Site Ratings',
      description: `${normFactors.length} FACTORS · ${sites.length} CANDIDATE SITES`,
      factors: normFactors,
      siteScores,
    },
    {
      stepIndex: 2,
      type: 'FINAL_ANSWER',
      title: 'Weighted Factor Rating Ranking',
      description: `RECOMMENDED SITE: ${bestSite.site} (WEIGHTED SCORE = ${bestSite.totalScore})`,
      method: 'FACTOR_RATING',
      factors: normFactors,
      rankedSites,
      bestSite,
    },
  ];

  return {
    method: 'FACTOR_RATING',
    factors: normFactors,
    rankedSites,
    bestSite,
    steps,
  };
}
