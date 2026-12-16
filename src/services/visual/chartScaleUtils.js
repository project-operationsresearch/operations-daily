import { formatNumericValue, DEFAULT_NUMBER_FORMAT } from '../numberFormatService';

/**
 * chartScaleUtils.js
 * Numerical scaling, nice axis tick generation, and NumberFormatContext-aware formatting
 * for 2D/3D SVG diagrams and simulation charts.
 */

export function clampFinite(val, fallback = 0) {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Generates aesthetically clean major tick marks covering [min, max].
 */
export function computeNiceTicks(minInput, maxInput, targetCount = 6) {
  let min = clampFinite(minInput, 0);
  let max = clampFinite(maxInput, 10);

  if (min > max) {
    [min, max] = [max, min];
  }
  if (Math.abs(max - min) < 1e-9) {
    min = min - 1;
    max = max + 1;
  }

  const count = Math.max(2, Math.round(targetCount));
  const rawRange = max - min;
  const rawStep = rawRange / (count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;

  let niceNorm;
  if (norm <= 1.2) niceNorm = 1;
  else if (norm <= 2.2) niceNorm = 2;
  else if (norm <= 5.2) niceNorm = 5;
  else niceNorm = 10;

  const step = niceNorm * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;

  const ticks = [];
  const maxIter = 50;
  for (let i = 0; i <= maxIter; i++) {
    const val = Number((start + i * step).toFixed(10));
    ticks.push(val);
    if (val >= end - step * 1e-6) break;
  }

  return {
    ticks,
    step,
    domainMin: ticks[0] ?? min,
    domainMax: ticks[ticks.length - 1] ?? max,
  };
}

/**
 * Linear scale helper with inverse mapping.
 */
export function createLinearScale(domainMin, domainMax, rangeMin, rangeMax) {
  const d0 = clampFinite(domainMin, 0);
  const d1 = clampFinite(domainMax, 1);
  const r0 = clampFinite(rangeMin, 0);
  const r1 = clampFinite(rangeMax, 100);
  const span = Math.abs(d1 - d0) < 1e-12 ? 1 : d1 - d0;
  const rSpan = r1 - r0;

  const fn = (val) => {
    const v = clampFinite(val, d0);
    return r0 + ((v - d0) / span) * rSpan;
  };

  fn.invert = (px) => {
    const p = clampFinite(px, r0);
    if (Math.abs(rSpan) < 1e-12) return d0;
    return d0 + ((p - r0) / rSpan) * span;
  };

  return fn;
}

/**
 * Formats numbers in SVG labels and tooltips respecting Exact Fraction vs Rounded Decimal settings.
 */
export function formatVizNumber(val, formatConfig = DEFAULT_NUMBER_FORMAT, compactDecimals = 3) {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return val > 0 ? '∞' : '-∞';
    if (Math.abs(val) < 1e-9) return '0';
  }
  const formatted = formatNumericValue(val, formatConfig);
  if (
    formatConfig?.mode === 'DECIMAL' &&
    typeof val === 'number' &&
    Math.abs(val) >= 1000 &&
    compactDecimals !== null
  ) {
    return Number(val.toFixed(Math.min(compactDecimals, formatConfig.decimalPlaces ?? 2))).toString();
  }
  return formatted;
}
