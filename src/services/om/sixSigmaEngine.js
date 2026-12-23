/**
 * Six Sigma Statistics & Design of Experiments (DOE) Engine (OM / DMAIC)
 * 1. Hypothesis Testing (1-Sample t, Welch 2-Sample t) & One-Way ANOVA (3-6 groups)
 * 2. Measurement System Analysis — Crossed Gage R&R (AIAG Average & Range Method)
 * 3. 2-Level Full Factorial DOE (2^2 & 2^3 designs, 1-3 replicates, Yates order)
 */

const round = (v, dp = 4) => (Number.isFinite(v) ? Number(v.toFixed(dp)) : v);

/* ── Statistical Distributions (Self-Contained, Zero Dependencies) ── */

function logGamma(z) {
  // Lanczos approximation (g=7, n=9)
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < p.length; i++) {
    x += p[i] / (zm + i);
  }
  const t = zm + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

function betaContinuedFraction(x, a, b) {
  const MAX_ITER = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAX_ITER; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regularizedIncompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(x, a, b)) / a;
  }
  return 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b;
}

export function studentTCdf(t, df) {
  if (!Number.isFinite(t) || df <= 0) return NaN;
  if (t === 0) return 0.5;
  const x = df / (df + t * t);
  const ib = regularizedIncompleteBeta(x, df / 2, 0.5);
  return t > 0 ? 1 - 0.5 * ib : 0.5 * ib;
}

export function studentTPValue(t, df, tail = 'TWO_TAILED') {
  const cdf = studentTCdf(t, df);
  if (tail === 'RIGHT_TAILED') return Math.max(0, Math.min(1, 1 - cdf));
  if (tail === 'LEFT_TAILED') return Math.max(0, Math.min(1, cdf));
  return Math.max(0, Math.min(1, 2 * Math.min(cdf, 1 - cdf)));
}

export function inverseStudentT(upperTailProb, df) {
  // Returns t > 0 such that P(T > t) = upperTailProb
  const target = 1 - upperTailProb;
  let lo = 0;
  let hi = 50;
  while (studentTCdf(hi, df) < target && hi < 1000) hi *= 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function fUpperTailPValue(f, df1, df2) {
  if (!Number.isFinite(f) || df1 <= 0 || df2 <= 0) return NaN;
  if (f <= 0) return 1;
  const x = df2 / (df2 + df1 * f);
  return Math.max(0, Math.min(1, regularizedIncompleteBeta(x, df2 / 2, df1 / 2)));
}

export function inverseF(alpha, df1, df2) {
  let lo = 0;
  let hi = 20;
  while (fUpperTailPValue(hi, df1, df2) > alpha && hi < 5000) hi *= 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (fUpperTailPValue(mid, df1, df2) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function parseNumberList(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((v) => String(v ?? '').trim())
      .filter((s) => s !== '')
      .map((s) => Number(s));
  }
  return String(raw ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map((s) => Number(s));
}

function calcSampleStats(vals) {
  const n = vals.length;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const ss = vals.reduce((a, v) => a + (v - mean) ** 2, 0);
  const variance = n > 1 ? ss / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  return { n, mean, ss, variance, stdDev };
}

/* ── AIAG Average & Range Gage R&R Constants ── */
const K1_TABLE = { 2: 0.8862, 3: 0.5908 };
const K2_TABLE = { 2: 0.7071, 3: 0.5231 };
const K3_TABLE = {
  3: 0.5231,
  4: 0.4467,
  5: 0.4030,
  6: 0.3742,
  7: 0.3534,
  8: 0.3375,
  9: 0.3249,
  10: 0.3146,
};

/* ── 1. Hypothesis Testing & One-Way ANOVA ── */
export function solveHypothesisAnova(payload = {}) {
  const subMode = payload.subMode || 'ONE_WAY_ANOVA';
  const alpha = [0.10, 0.05, 0.01].includes(Number(payload.alpha)) ? Number(payload.alpha) : 0.05;
  const tail = ['TWO_TAILED', 'RIGHT_TAILED', 'LEFT_TAILED'].includes(payload.tail)
    ? payload.tail
    : 'TWO_TAILED';

  if (subMode === 'ONE_SAMPLE_T') {
    const mu0 = Number(payload.mu0);
    if (!Number.isFinite(mu0)) {
      return { error: 'Hypothesized mean (μ₀) must be a valid number.' };
    }
    const vals = parseNumberList(payload.sample1);
    if (vals.length < 2 || vals.some((v) => !Number.isFinite(v))) {
      return { error: '1-Sample t-Test requires at least 2 valid numeric observations.' };
    }
    const st = calcSampleStats(vals);
    if (st.stdDev <= 1e-12) {
      return { error: 'Sample standard deviation is zero; cannot compute t-statistic.' };
    }
    const df = st.n - 1;
    const se = st.stdDev / Math.sqrt(st.n);
    const tStat = (st.mean - mu0) / se;
    const pValue = studentTPValue(tStat, df, tail);
    const tCritMag = inverseStudentT(tail === 'TWO_TAILED' ? alpha / 2 : alpha, df);
    const tCritLabel =
      tail === 'TWO_TAILED'
        ? `±${round(tCritMag, 4)}`
        : tail === 'RIGHT_TAILED'
          ? `+${round(tCritMag, 4)}`
          : `-${round(tCritMag, 4)}`;
    const reject = pValue < alpha;
    const ciHalf = inverseStudentT(alpha / 2, df) * se;

    const h1Sign = tail === 'TWO_TAILED' ? '≠' : tail === 'RIGHT_TAILED' ? '>' : '<';
    const verdict = reject ? 'REJECT H₀ (STATISTICALLY SIGNIFICANT)' : 'FAIL TO REJECT H₀';

    return {
      mode: 'HYPOTHESIS_ANOVA',
      subMode: 'ONE_SAMPLE_T',
      alpha,
      tail,
      mu0: round(mu0, 4),
      n: st.n,
      mean: round(st.mean, 4),
      stdDev: round(st.stdDev, 4),
      se: round(se, 4),
      df,
      tStat: round(tStat, 4),
      tCrit: round(tCritMag, 4),
      tCritLabel,
      pValue: round(pValue, 6),
      ciLow: round(st.mean - ciHalf, 4),
      ciHigh: round(st.mean + ciHalf, 4),
      reject,
      verdict,
      primaryRecommendation: `${verdict} (t=${round(tStat, 3)}, p=${round(pValue, 4)})`,
      steps: [
        {
          type: 'GIVEN',
          title: 'STEP 1: HYPOTHESES & SAMPLE DATA (1-SAMPLE t-TEST)',
          description: `H₀: μ = ${mu0} vs. H₁: μ ${h1Sign} ${mu0} · α = ${alpha} · n = ${st.n}`,
          subMode: 'ONE_SAMPLE_T',
          groups: [{ label: 'Sample 1', n: st.n, mean: round(st.mean, 4), stdDev: round(st.stdDev, 4), values: vals }],
        },
        {
          type: 'TEST_COMPUTATION',
          title: 'STEP 2: t-STATISTIC, CRITICAL VALUE & p-VALUE',
          description: `t = (x̄ − μ₀) / (s / √n) = ${round(tStat, 4)} · df = ${df} · p = ${round(pValue, 6)}`,
          subMode: 'ONE_SAMPLE_T',
          metrics: {
            n: st.n,
            mean: round(st.mean, 4),
            stdDev: round(st.stdDev, 4),
            se: round(se, 4),
            df,
            tStat: round(tStat, 4),
            tCritLabel,
            pValue: round(pValue, 6),
            alpha,
            ciLow: round(st.mean - ciHalf, 4),
            ciHigh: round(st.mean + ciHalf, 4),
          },
        },
        {
          type: 'FINAL_ANSWER',
          title: 'STEP 3: HYPOTHESIS TEST DECISION',
          description: `${verdict} at α = ${alpha} (p = ${round(pValue, 4)})`,
          subMode: 'ONE_SAMPLE_T',
          reject,
          verdict,
          statLabel: 't-STATISTIC',
          statValue: round(tStat, 4),
          critValue: tCritLabel,
          pValue: round(pValue, 6),
          alpha,
          ciText: `[${round(st.mean - ciHalf, 4)}, ${round(st.mean + ciHalf, 4)}]`,
        },
      ],
    };
  }

  if (subMode === 'TWO_SAMPLE_T') {
    const v1 = parseNumberList(payload.sample1);
    const v2 = parseNumberList(payload.sample2);
    if (v1.length < 2 || v2.length < 2 || v1.some((v) => !Number.isFinite(v)) || v2.some((v) => !Number.isFinite(v))) {
      return { error: '2-Sample Welch t-Test requires at least 2 valid numbers in each sample.' };
    }
    const s1 = calcSampleStats(v1);
    const s2 = calcSampleStats(v2);
    const v1n = s1.variance / s1.n;
    const v2n = s2.variance / s2.n;
    const se = Math.sqrt(v1n + v2n);
    if (se <= 1e-12) {
      return { error: 'Combined standard error is zero; samples have zero variance.' };
    }
    const diff = s1.mean - s2.mean;
    const tStat = diff / se;
    const denom = (v1n * v1n) / (s1.n - 1) + (v2n * v2n) / (s2.n - 1);
    const df = denom > 0 ? ((v1n + v2n) ** 2) / denom : s1.n + s2.n - 2;
    const pValue = studentTPValue(tStat, df, tail);
    const tCritMag = inverseStudentT(tail === 'TWO_TAILED' ? alpha / 2 : alpha, df);
    const tCritLabel =
      tail === 'TWO_TAILED'
        ? `±${round(tCritMag, 4)}`
        : tail === 'RIGHT_TAILED'
          ? `+${round(tCritMag, 4)}`
          : `-${round(tCritMag, 4)}`;
    const reject = pValue < alpha;
    const ciHalf = inverseStudentT(alpha / 2, df) * se;
    const h1Sign = tail === 'TWO_TAILED' ? '≠' : tail === 'RIGHT_TAILED' ? '>' : '<';
    const verdict = reject ? 'REJECT H₀ (MEANS DIFFER SIGNIFICANTLY)' : 'FAIL TO REJECT H₀';

    return {
      mode: 'HYPOTHESIS_ANOVA',
      subMode: 'TWO_SAMPLE_T',
      alpha,
      tail,
      meanDiff: round(diff, 4),
      se: round(se, 4),
      df: round(df, 2),
      tStat: round(tStat, 4),
      tCrit: round(tCritMag, 4),
      tCritLabel,
      pValue: round(pValue, 6),
      ciLow: round(diff - ciHalf, 4),
      ciHigh: round(diff + ciHalf, 4),
      reject,
      verdict,
      groups: [
        { label: payload.sample1Label || 'Sample 1', n: s1.n, mean: round(s1.mean, 4), stdDev: round(s1.stdDev, 4) },
        { label: payload.sample2Label || 'Sample 2', n: s2.n, mean: round(s2.mean, 4), stdDev: round(s2.stdDev, 4) },
      ],
      primaryRecommendation: `${verdict} (t=${round(tStat, 3)}, p=${round(pValue, 4)})`,
      steps: [
        {
          type: 'GIVEN',
          title: 'STEP 1: HYPOTHESES & SAMPLE SUMMARIES (WELCH 2-SAMPLE t)',
          description: `H₀: μ₁ − μ₂ = 0 vs. H₁: μ₁ − μ₂ ${h1Sign} 0 · α = ${alpha}`,
          subMode: 'TWO_SAMPLE_T',
          groups: [
            { label: payload.sample1Label || 'Sample 1', n: s1.n, mean: round(s1.mean, 4), stdDev: round(s1.stdDev, 4), values: v1 },
            { label: payload.sample2Label || 'Sample 2', n: s2.n, mean: round(s2.mean, 4), stdDev: round(s2.stdDev, 4), values: v2 },
          ],
        },
        {
          type: 'TEST_COMPUTATION',
          title: 'STEP 2: WELCH–SATTERTHWAITE t-TEST COMPUTATION',
          description: `x̄₁ − x̄₂ = ${round(diff, 4)} · SE = ${round(se, 4)} · df = ${round(df, 2)} · t = ${round(tStat, 4)}`,
          subMode: 'TWO_SAMPLE_T',
          metrics: {
            diff: round(diff, 4),
            se: round(se, 4),
            df: round(df, 2),
            tStat: round(tStat, 4),
            tCritLabel,
            pValue: round(pValue, 6),
            alpha,
            ciLow: round(diff - ciHalf, 4),
            ciHigh: round(diff + ciHalf, 4),
          },
        },
        {
          type: 'FINAL_ANSWER',
          title: 'STEP 3: HYPOTHESIS TEST DECISION',
          description: `${verdict} at α = ${alpha} (p = ${round(pValue, 4)})`,
          subMode: 'TWO_SAMPLE_T',
          reject,
          verdict,
          statLabel: 'WELCH t-STATISTIC',
          statValue: round(tStat, 4),
          critValue: tCritLabel,
          pValue: round(pValue, 6),
          alpha,
          ciText: `[${round(diff - ciHalf, 4)}, ${round(diff + ciHalf, 4)}]`,
        },
      ],
    };
  }

  // ONE_WAY_ANOVA (3 to 6 groups)
  const rawGroups = Array.isArray(payload.groups) ? payload.groups : [];
  if (rawGroups.length < 3 || rawGroups.length > 6) {
    return { error: 'One-Way ANOVA requires 3 to 6 groups.' };
  }

  const parsedGroups = [];
  let totalN = 0;
  let grandSum = 0;
  for (let i = 0; i < rawGroups.length; i++) {
    const g = rawGroups[i] || {};
    const label = String(g.label || `Group ${i + 1}`).trim();
    const vals = parseNumberList(g.values);
    if (vals.length < 2 || vals.some((v) => !Number.isFinite(v))) {
      return { error: `${label} requires at least 2 valid numeric observations.` };
    }
    const st = calcSampleStats(vals);
    totalN += st.n;
    grandSum += vals.reduce((a, b) => a + b, 0);
    parsedGroups.push({
      label,
      n: st.n,
      mean: st.mean,
      stdDev: st.stdDev,
      variance: st.variance,
      ss: st.ss,
      values: vals,
    });
  }

  const k = parsedGroups.length;
  const grandMean = grandSum / totalN;
  const ssBetween = parsedGroups.reduce((acc, g) => acc + g.n * (g.mean - grandMean) ** 2, 0);
  const ssWithin = parsedGroups.reduce((acc, g) => acc + g.ss, 0);
  const ssTotal = ssBetween + ssWithin;
  const dfBetween = k - 1;
  const dfWithin = totalN - k;
  const dfTotal = totalN - 1;
  const msBetween = ssBetween / dfBetween;
  const msWithin = dfWithin > 0 ? ssWithin / dfWithin : 0;

  if (msWithin <= 1e-12) {
    return { error: 'Within-group variance (MS_within) is zero; cannot compute finite F-statistic.' };
  }

  const fStat = msBetween / msWithin;
  const fCrit = inverseF(alpha, dfBetween, dfWithin);
  const pValue = fUpperTailPValue(fStat, dfBetween, dfWithin);
  const reject = pValue < alpha;
  const rSquared = ssTotal > 0 ? (ssBetween / ssTotal) * 100 : 0;
  const verdict = reject
    ? 'REJECT H₀ (AT LEAST ONE GROUP MEAN DIFFERS)'
    : 'FAIL TO REJECT H₀ (NO SIGNIFICANT DIFFERENCE)';

  const cleanGroups = parsedGroups.map((g) => ({
    label: g.label,
    n: g.n,
    mean: round(g.mean, 4),
    stdDev: round(g.stdDev, 4),
    variance: round(g.variance, 4),
  }));

  return {
    mode: 'HYPOTHESIS_ANOVA',
    subMode: 'ONE_WAY_ANOVA',
    alpha,
    k,
    totalN,
    grandMean: round(grandMean, 4),
    ssBetween: round(ssBetween, 4),
    ssWithin: round(ssWithin, 4),
    ssTotal: round(ssTotal, 4),
    dfBetween,
    dfWithin,
    dfTotal,
    msBetween: round(msBetween, 4),
    msWithin: round(msWithin, 4),
    fStat: round(fStat, 4),
    fCrit: round(fCrit, 4),
    pValue: round(pValue, 6),
    rSquaredPct: round(rSquared, 2),
    reject,
    verdict,
    groups: cleanGroups,
    primaryRecommendation: `${verdict} (F=${round(fStat, 3)}, p=${round(pValue, 4)})`,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: GROUP SUMMARIES (ONE-WAY ANOVA)',
        description: `${k} groups · Total N = ${totalN} · Grand Mean = ${round(grandMean, 4)} · α = ${alpha}`,
        subMode: 'ONE_WAY_ANOVA',
        groups: cleanGroups,
      },
      {
        type: 'ANOVA_TABLE',
        title: 'STEP 2: ANOVA VARIANCE DECOMPOSITION TABLE',
        description: `F = MS_between / MS_within = ${round(msBetween, 4)} / ${round(msWithin, 4)} = ${round(fStat, 4)}`,
        rows: [
          {
            source: 'Between Groups',
            ss: round(ssBetween, 4),
            df: dfBetween,
            ms: round(msBetween, 4),
            f: round(fStat, 4),
            pValue: round(pValue, 6),
            fCrit: round(fCrit, 4),
          },
          {
            source: 'Within Groups (Error)',
            ss: round(ssWithin, 4),
            df: dfWithin,
            ms: round(msWithin, 4),
            f: '—',
            pValue: '—',
            fCrit: '—',
          },
          {
            source: 'Total',
            ss: round(ssTotal, 4),
            df: dfTotal,
            ms: '—',
            f: '—',
            pValue: '—',
            fCrit: '—',
          },
        ],
        rSquaredPct: round(rSquared, 2),
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: ONE-WAY ANOVA DECISION',
        description: `${verdict} · F = ${round(fStat, 4)} vs. F_{crit} = ${round(fCrit, 4)} · p = ${round(pValue, 4)}`,
        subMode: 'ONE_WAY_ANOVA',
        reject,
        verdict,
        statLabel: 'F-STATISTIC',
        statValue: round(fStat, 4),
        critValue: round(fCrit, 4),
        pValue: round(pValue, 6),
        alpha,
        rSquaredPct: round(rSquared, 2),
      },
    ],
  };
}

/* ── 2. Measurement System Analysis — Crossed Gage R&R (AIAG X̄ & R) ── */
export function solveGageRR(payload = {}) {
  const numOperators = Math.round(Number(payload.numOperators || 0));
  const numParts = Math.round(Number(payload.numParts || 0));
  const numTrials = Math.round(Number(payload.numTrials || 0));
  const measurements = payload.measurements; // [opIdx][partIdx][trialIdx]
  const rawUsl = payload.usl !== '' && payload.usl !== null && payload.usl !== undefined ? Number(payload.usl) : null;
  const rawLsl = payload.lsl !== '' && payload.lsl !== null && payload.lsl !== undefined ? Number(payload.lsl) : null;
  const hasTol = rawUsl !== null && rawLsl !== null && Number.isFinite(rawUsl) && Number.isFinite(rawLsl) && rawUsl > rawLsl;
  const tolerance = hasTol ? rawUsl - rawLsl : null;

  if (numOperators < 2 || numOperators > 3) {
    return { error: 'Gage R&R (AIAG X̄ & R) supports 2 to 3 operators.' };
  }
  if (numParts < 3 || numParts > 10) {
    return { error: 'Gage R&R (AIAG X̄ & R) supports 3 to 10 parts.' };
  }
  if (numTrials < 2 || numTrials > 3) {
    return { error: 'Gage R&R (AIAG X̄ & R) supports 2 to 3 trials per part.' };
  }
  if (!Array.isArray(measurements) || measurements.length < numOperators) {
    return { error: 'Missing operator measurement rows for Gage R&R.' };
  }

  const operatorMeans = [];
  const operatorRanges = [];
  const partSums = new Array(numParts).fill(0);

  for (let o = 0; o < numOperators; o++) {
    let opTotal = 0;
    let opRangeSum = 0;
    for (let p = 0; p < numParts; p++) {
      const trials = measurements[o]?.[p];
      if (!Array.isArray(trials) || trials.length < numTrials) {
        return { error: `Operator ${o + 1}, Part ${p + 1} is missing trial values.` };
      }
      const nums = [];
      for (let t = 0; t < numTrials; t++) {
        const val = Number(trials[t]);
        if (!Number.isFinite(val)) {
          return { error: `Invalid measurement at Operator ${o + 1}, Part ${p + 1}, Trial ${t + 1}.` };
        }
        nums.push(val);
        opTotal += val;
        partSums[p] += val;
      }
      opRangeSum += Math.max(...nums) - Math.min(...nums);
    }
    operatorMeans.push(opTotal / (numParts * numTrials));
    operatorRanges.push(opRangeSum / numParts);
  }

  const partMeans = partSums.map((s) => s / (numOperators * numTrials));
  const rBarBar = operatorRanges.reduce((a, b) => a + b, 0) / numOperators;
  const xDiff = Math.max(...operatorMeans) - Math.min(...operatorMeans);
  const rPart = Math.max(...partMeans) - Math.min(...partMeans);

  const k1 = K1_TABLE[numTrials];
  const k2 = K2_TABLE[numOperators];
  const k3 = K3_TABLE[numParts];

  const ev = rBarBar * k1; // Repeatability (Equipment Variation)
  const avSq = Math.max(0, (xDiff * k2) ** 2 - (ev * ev) / (numParts * numTrials));
  const av = Math.sqrt(avSq); // Reproducibility (Appraiser Variation)
  const grr = Math.sqrt(ev * ev + av * av);
  const pv = rPart * k3; // Part-to-Part Variation
  const tv = Math.sqrt(grr * grr + pv * pv); // Total Variation

  if (tv <= 1e-12) {
    return { error: 'Total variation (TV) is zero; measurements are all identical.' };
  }

  const pctEV = (ev / tv) * 100;
  const pctAV = (av / tv) * 100;
  const pctGRR = (grr / tv) * 100;
  const pctPV = (pv / tv) * 100;
  const pctTolGRR = hasTol ? ((6 * grr) / tolerance) * 100 : null;
  const ndc = grr > 1e-12 ? Math.max(1, Math.floor(1.41 * (pv / grr))) : 999;

  const aiagVerdict =
    pctGRR < 10
      ? 'ACCEPTABLE (%GRR < 10%)'
      : pctGRR <= 30
        ? 'MARGINAL (10% ≤ %GRR ≤ 30%)'
        : 'UNACCEPTABLE (%GRR > 30%)';

  const operatorSummary = operatorMeans.map((m, idx) => ({
    operator: payload.operatorNames?.[idx] || `Operator ${String.fromCharCode(65 + idx)}`,
    mean: round(m, 4),
    avgRange: round(operatorRanges[idx], 4),
  }));

  const components = [
    { source: 'Repeatability (EV)', stdDev: round(ev, 5), studyVar6s: round(6 * ev, 5), pctStudyVar: round(pctEV, 2), pctTolerance: hasTol ? round(((6 * ev) / tolerance) * 100, 2) : null },
    { source: 'Reproducibility (AV)', stdDev: round(av, 5), studyVar6s: round(6 * av, 5), pctStudyVar: round(pctAV, 2), pctTolerance: hasTol ? round(((6 * av) / tolerance) * 100, 2) : null },
    { source: 'Total Gage R&R (GRR)', stdDev: round(grr, 5), studyVar6s: round(6 * grr, 5), pctStudyVar: round(pctGRR, 2), pctTolerance: pctTolGRR !== null ? round(pctTolGRR, 2) : null },
    { source: 'Part-to-Part (PV)', stdDev: round(pv, 5), studyVar6s: round(6 * pv, 5), pctStudyVar: round(pctPV, 2), pctTolerance: hasTol ? round(((6 * pv) / tolerance) * 100, 2) : null },
    { source: 'Total Variation (TV)', stdDev: round(tv, 5), studyVar6s: round(6 * tv, 5), pctStudyVar: 100, pctTolerance: hasTol ? round(((6 * tv) / tolerance) * 100, 2) : null },
  ];

  return {
    mode: 'GAGE_RR',
    numOperators,
    numParts,
    numTrials,
    hasTolerance: hasTol,
    tolerance: hasTol ? round(tolerance, 4) : null,
    rBarBar: round(rBarBar, 5),
    xDiff: round(xDiff, 5),
    rPart: round(rPart, 5),
    k1,
    k2,
    k3,
    ev: round(ev, 5),
    av: round(av, 5),
    grr: round(grr, 5),
    pv: round(pv, 5),
    tv: round(tv, 5),
    pctEV: round(pctEV, 2),
    pctAV: round(pctAV, 2),
    pctGRR: round(pctGRR, 2),
    pctPV: round(pctPV, 2),
    pctTolGRR: pctTolGRR !== null ? round(pctTolGRR, 2) : null,
    ndc,
    aiagVerdict,
    operatorSummary,
    components,
    primaryRecommendation: `%GRR = ${round(pctGRR, 2)}% · ndc = ${ndc} (${aiagVerdict})`,
    steps: [
      {
        type: 'GIVEN',
        title: 'STEP 1: OPERATOR SUMMARY & AIAG CONSTANTS',
        description: `${numOperators} operators × ${numParts} parts × ${numTrials} trials · K₁=${k1}, K₂=${k2}, K₃=${k3}`,
        operatorSummary,
        rBarBar: round(rBarBar, 5),
        xDiff: round(xDiff, 5),
        rPart: round(rPart, 5),
      },
      {
        type: 'GAGE_RR_TABLE',
        title: 'STEP 2: VARIATION COMPONENTS (EV, AV, GRR, PV, TV)',
        description: 'GRR = √(EV² + AV²) · TV = √(GRR² + PV²) · ndc = ⌊1.41 · PV / GRR⌋',
        components,
        hasTolerance: hasTol,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: AIAG MEASUREMENT SYSTEM VERDICT',
        description: `%GRR = ${round(pctGRR, 2)}% · ndc = ${ndc} (${aiagVerdict})`,
        pctGRR: round(pctGRR, 2),
        pctTolGRR: pctTolGRR !== null ? round(pctTolGRR, 2) : null,
        ndc,
        aiagVerdict,
        grr: round(grr, 5),
        pv: round(pv, 5),
        tv: round(tv, 5),
      },
    ],
  };
}

/* ── 3. 2-Level Full Factorial DOE (2^2 & 2^3) ── */
export function buildFactorialDesignMatrix(numFactors = 2) {
  if (numFactors === 3) {
    return [
      { run: 1, label: '(1)', A: -1, B: -1, C: -1 },
      { run: 2, label: 'a', A: 1, B: -1, C: -1 },
      { run: 3, label: 'b', A: -1, B: 1, C: -1 },
      { run: 4, label: 'ab', A: 1, B: 1, C: -1 },
      { run: 5, label: 'c', A: -1, B: -1, C: 1 },
      { run: 6, label: 'ac', A: 1, B: -1, C: 1 },
      { run: 7, label: 'bc', A: -1, B: 1, C: 1 },
      { run: 8, label: 'abc', A: 1, B: 1, C: 1 },
    ];
  }
  return [
    { run: 1, label: '(1)', A: -1, B: -1 },
    { run: 2, label: 'a', A: 1, B: -1 },
    { run: 3, label: 'b', A: -1, B: 1 },
    { run: 4, label: 'ab', A: 1, B: 1 },
  ];
}

export function solveDoeFactorial(payload = {}) {
  const numFactors = Number(payload.numFactors) === 3 ? 3 : 2;
  const replicates = Math.min(3, Math.max(1, Math.round(Number(payload.replicates || 1))));
  const objective = payload.objective === 'MINIMIZE' ? 'MINIMIZE' : 'MAXIMIZE';
  const factorNames = [
    String(payload.factorNames?.[0] || 'Factor A').trim(),
    String(payload.factorNames?.[1] || 'Factor B').trim(),
    ...(numFactors === 3 ? [String(payload.factorNames?.[2] || 'Factor C').trim()] : []),
  ];

  const design = buildFactorialDesignMatrix(numFactors);
  const rawResponses = payload.responses; // [runIdx][repIdx]

  if (!Array.isArray(rawResponses) || rawResponses.length < design.length) {
    return { error: `Expected ${design.length} treatment combinations for a 2^${numFactors} factorial design.` };
  }

  const runs = [];
  let grandSum = 0;
  const totalObs = design.length * replicates;
  for (let i = 0; i < design.length; i++) {
    const reps = [];
    for (let r = 0; r < replicates; r++) {
      const val = Number(rawResponses[i]?.[r]);
      if (!Number.isFinite(val)) {
        return { error: `Invalid response at Run ${i + 1} (${design[i].label}), Replicate ${r + 1}.` };
      }
      reps.push(val);
      grandSum += val;
    }
    const mean = reps.reduce((a, b) => a + b, 0) / replicates;
    runs.push({ ...design[i], responses: reps, mean });
  }

  const grandMean = grandSum / totalObs;
  let ssTotal = 0;
  let ssError = 0;
  for (const run of runs) {
    for (const y of run.responses) {
      ssTotal += (y - grandMean) ** 2;
      ssError += (y - run.mean) ** 2;
    }
  }

  const termDefs =
    numFactors === 3
      ? [
          { code: 'A', label: factorNames[0], sign: (r) => r.A },
          { code: 'B', label: factorNames[1], sign: (r) => r.B },
          { code: 'C', label: factorNames[2], sign: (r) => r.C },
          { code: 'AB', label: `${factorNames[0]} × ${factorNames[1]}`, sign: (r) => r.A * r.B },
          { code: 'AC', label: `${factorNames[0]} × ${factorNames[2]}`, sign: (r) => r.A * r.C },
          { code: 'BC', label: `${factorNames[1]} × ${factorNames[2]}`, sign: (r) => r.B * r.C },
          { code: 'ABC', label: `${factorNames[0]} × ${factorNames[1]} × ${factorNames[2]}`, sign: (r) => r.A * r.B * r.C },
        ]
      : [
          { code: 'A', label: factorNames[0], sign: (r) => r.A },
          { code: 'B', label: factorNames[1], sign: (r) => r.B },
          { code: 'AB', label: `${factorNames[0]} × ${factorNames[1]}`, sign: (r) => r.A * r.B },
        ];

  const effects = termDefs.map((td) => {
    let contrast = 0;
    for (const r of runs) {
      for (const y of r.responses) {
        contrast += td.sign(r) * y;
      }
    }
    const effect = contrast / (totalObs / 2);
    const coeff = effect / 2;
    const ss = (contrast * contrast) / totalObs;
    const pctContribution = ssTotal > 1e-12 ? (ss / ssTotal) * 100 : 0;
    return {
      code: td.code,
      label: td.label,
      effect: round(effect, 4),
      coeff: round(coeff, 4),
      ss: round(ss, 4),
      pctContribution: round(pctContribution, 2),
      isSignificant: pctContribution >= 10,
    };
  });

  const sortedEffects = [...effects].sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
  const eqTerms = [round(grandMean, 4).toString()];
  for (const eff of effects) {
    if (Math.abs(eff.coeff) >= 1e-6) {
      const sign = eff.coeff >= 0 ? ' + ' : ' − ';
      eqTerms.push(`${sign}${round(Math.abs(eff.coeff), 4)}${eff.code}`);
    }
  }
  const regressionEquation = `ŷ = ${eqTerms.join('')}`;

  const optimalRun = [...runs].sort((a, b) =>
    objective === 'MINIMIZE' ? a.mean - b.mean : b.mean - a.mean
  )[0];
  const optimalSettings = {
    A: optimalRun.A === 1 ? 'HIGH (+1)' : 'LOW (-1)',
    B: optimalRun.B === 1 ? 'HIGH (+1)' : 'LOW (-1)',
    ...(numFactors === 3 ? { C: optimalRun.C === 1 ? 'HIGH (+1)' : 'LOW (-1)' } : {}),
  };

  const runsRounded = runs.map((r) => ({ ...r, mean: round(r.mean, 4) }));
  const ssErrorPct = ssTotal > 1e-12 ? round((ssError / ssTotal) * 100, 2) : 0;

  return {
    mode: 'DOE_FACTORIAL',
    numFactors,
    replicates,
    objective,
    factorNames,
    grandMean: round(grandMean, 4),
    ssTotal: round(ssTotal, 4),
    ssError: round(ssError, 4),
    ssErrorPct,
    runs: runsRounded,
    effects,
    sortedEffects,
    regressionEquation,
    optimalRun: { ...optimalRun, mean: round(optimalRun.mean, 4) },
    optimalSettings,
    primaryRecommendation: `Run ${optimalRun.label} (ŷ=${round(optimalRun.mean, 3)}) · Top driver: ${sortedEffects[0].code}`,
    steps: [
      {
        type: 'GIVEN',
        title: `STEP 1: 2^${numFactors} FACTORIAL DESIGN MATRIX & RESPONSES`,
        description: `${design.length} runs × ${replicates} replicate(s) = ${totalObs} observations · Grand Mean b₀ = ${round(grandMean, 4)}`,
        numFactors,
        factorNames,
        replicates,
        runs: runsRounded,
      },
      {
        type: 'DOE_EFFECTS_TABLE',
        title: 'STEP 2: MAIN EFFECTS, INTERACTIONS & SUM OF SQUARES',
        description: `Effect = (Σ+ − Σ−) / (N/2) · Coded Coefficient b = Effect / 2 · Pure Error SS = ${round(ssError, 4)} (${ssErrorPct}%)`,
        effects,
        ssTotal: round(ssTotal, 4),
        ssError: round(ssError, 4),
        ssErrorPct,
      },
      {
        type: 'FINAL_ANSWER',
        title: 'STEP 3: CODED REGRESSION MODEL & OPTIMAL SETTINGS',
        description: `${regressionEquation} · Best (${objective}): ${optimalRun.label} (mean = ${round(optimalRun.mean, 4)})`,
        regressionEquation,
        objective,
        factorNames,
        optimalRun: { ...optimalRun, mean: round(optimalRun.mean, 4) },
        optimalSettings,
        topEffect: sortedEffects[0],
      },
    ],
  };
}

/* ── Presets & Random Generators ── */
export const SIX_SIGMA_PRESETS = {
  ONE_SAMPLE_T: {
    id: 'one_sample_shaft',
    label: 'Shaft Diameter Target Check (μ₀ = 25.00 mm)',
    subMode: 'ONE_SAMPLE_T',
    alpha: 0.05,
    tail: 'TWO_TAILED',
    mu0: '25.00',
    sample1: '25.04, 25.02, 25.05, 25.01, 25.06, 25.03, 25.04, 25.02, 25.05, 25.03',
  },
  TWO_SAMPLE_T: {
    id: 'two_sample_lines',
    label: 'Line A vs. Line B Cycle Time (sec)',
    subMode: 'TWO_SAMPLE_T',
    alpha: 0.05,
    tail: 'TWO_TAILED',
    sample1Label: 'Line A',
    sample2Label: 'Line B',
    sample1: '42.1, 41.8, 43.0, 42.4, 41.9, 42.6, 42.3, 42.0',
    sample2: '44.2, 43.8, 44.5, 44.1, 43.6, 44.9, 44.0, 44.3',
  },
  ONE_WAY_ANOVA: {
    id: 'anova_suppliers',
    label: '3-Supplier Tensile Strength (MPa)',
    subMode: 'ONE_WAY_ANOVA',
    alpha: 0.05,
    groups: [
      { label: 'Supplier A', values: '312, 318, 315, 314, 316, 313' },
      { label: 'Supplier B', values: '325, 329, 322, 327, 324, 326' },
      { label: 'Supplier C', values: '318, 320, 317, 319, 321, 316' },
    ],
  },
  GAGE_RR: {
    id: 'gage_rr_caliper',
    label: 'Digital Caliper MSA (3 Ops × 5 Parts × 2 Trials)',
    numOperators: 3,
    numParts: 5,
    numTrials: 2,
    usl: '10.50',
    lsl: '9.50',
    operatorNames: ['Op A', 'Op B', 'Op C'],
    measurements: [
      [[10.02, 10.01], [9.82, 9.83], [10.22, 10.21], [9.95, 9.96], [10.12, 10.13]],
      [[10.01, 10.03], [9.81, 9.82], [10.23, 10.21], [9.96, 9.95], [10.13, 10.12]],
      [[10.03, 10.02], [9.83, 9.81], [10.21, 10.22], [9.95, 9.94], [10.12, 10.14]],
    ],
  },
  DOE_2_2: {
    id: 'doe_etch',
    label: '2² Yield Optimization (Temp × Pressure)',
    numFactors: 2,
    replicates: 2,
    objective: 'MAXIMIZE',
    factorNames: ['Temperature', 'Pressure'],
    responses: [
      ['72.1', '73.3'],
      ['80.4', '81.2'],
      ['76.2', '75.8'],
      ['88.5', '89.1'],
    ],
  },
  DOE_2_3: {
    id: 'doe_coating',
    label: '2³ Coating Adhesion (Temp × Speed × Cure)',
    numFactors: 3,
    replicates: 2,
    objective: 'MAXIMIZE',
    factorNames: ['Temp', 'Speed', 'Cure Time'],
    responses: [
      ['58.2', '59.4'],
      ['68.0', '69.2'],
      ['55.1', '54.9'],
      ['66.3', '65.7'],
      ['63.4', '64.0'],
      ['78.1', '79.3'],
      ['61.0', '60.4'],
      ['74.8', '75.6'],
    ],
  },
};

export function generateRandomSixSigmaProblem(mode = 'HYPOTHESIS_ANOVA', subMode = 'ONE_WAY_ANOVA') {
  if (mode === 'GAGE_RR') {
    const baseParts = Array.from({ length: 5 }, (_, p) => 10 + (p - 2) * 0.22 + (Math.random() - 0.5) * 0.06);
    const opBias = [0, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02];
    const measurements = opBias.map((bias) =>
      baseParts.map((pv) => [
        String(round(pv + bias + (Math.random() - 0.5) * 0.03, 3)),
        String(round(pv + bias + (Math.random() - 0.5) * 0.03, 3)),
      ])
    );
    return {
      ...SIX_SIGMA_PRESETS.GAGE_RR,
      measurements,
    };
  }
  if (mode === 'DOE_FACTORIAL') {
    const b0 = 65 + Math.random() * 15;
    const bA = 3 + Math.random() * 5;
    const bB = -2 + Math.random() * 6;
    const bAB = -1.5 + Math.random() * 4;
    const design = buildFactorialDesignMatrix(2);
    const responses = design.map((d) => [
      String(round(b0 + bA * d.A + bB * d.B + bAB * d.A * d.B + (Math.random() - 0.5) * 1.4, 2)),
      String(round(b0 + bA * d.A + bB * d.B + bAB * d.A * d.B + (Math.random() - 0.5) * 1.4, 2)),
    ]);
    return {
      ...SIX_SIGMA_PRESETS.DOE_2_2,
      responses,
    };
  }
  if (subMode === 'ONE_SAMPLE_T') {
    const center = 25 + (Math.random() > 0.5 ? 0.04 : 0.005);
    const vals = Array.from({ length: 10 }, () => round(center + (Math.random() - 0.5) * 0.04, 3));
    return { ...SIX_SIGMA_PRESETS.ONE_SAMPLE_T, sample1: vals.join(', ') };
  }
  if (subMode === 'TWO_SAMPLE_T') {
    const m1 = 42 + (Math.random() - 0.5) * 1;
    const m2 = m1 + (Math.random() > 0.4 ? 1.8 : 0.2);
    const s1 = Array.from({ length: 8 }, () => round(m1 + (Math.random() - 0.5) * 1.2, 2));
    const s2 = Array.from({ length: 8 }, () => round(m2 + (Math.random() - 0.5) * 1.2, 2));
    return { ...SIX_SIGMA_PRESETS.TWO_SAMPLE_T, sample1: s1.join(', '), sample2: s2.join(', ') };
  }
  const bases = [312, 322 + Math.round(Math.random() * 6), 317];
  return {
    ...SIX_SIGMA_PRESETS.ONE_WAY_ANOVA,
    groups: bases.map((b, idx) => ({
      label: `Supplier ${String.fromCharCode(65 + idx)}`,
      values: Array.from({ length: 6 }, () => round(b + (Math.random() - 0.5) * 7, 1)).join(', '),
    })),
  };
}
